import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import {
  ALLOWED_ENTITIES,
  GLOBAL_ENTITIES,
  checkLoginRateLimit,
  clearLoginFailures,
  clearSessionCookie,
  getSessionFromRequest,
  hashPassword,
  hasFeaturePermission,
  isOwnerOnly,
  isBcryptHash,
  recordLoginFailure,
  rowVisibleForUser,
  sanitizeUser,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "./_auth.js";

function getDbUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ""
  );
}

let pool = null;
let initialized = false;

function getPool() {
  const dbUrl = getDbUrl();
  if (!dbUrl) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: dbUrl,
      ssl: dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

function matchCondition(actual, expected) {
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    return Object.entries(expected).every(([op, target]) => {
      if (op === "$ne") return (actual ?? "") !== target;
      if (op === "$eq") return actual === target;
      if (op === "$gte") return actual != null && String(actual) >= String(target);
      if (op === "$lte") return actual != null && String(actual) <= String(target);
      if (op === "$gt") return actual != null && String(actual) > String(target);
      if (op === "$lt") return actual != null && String(actual) < String(target);
      if (op === "$in") return Array.isArray(target) && target.includes(actual);
      if (op === "$nin") return Array.isArray(target) && !target.includes(actual);
      if (op === "$regex") return new RegExp(target, "i").test(String(actual ?? ""));
      return actual === expected;
    });
  }
  return actual === expected;
}

function matchesQuery(row, query = {}) {
  if (!query || typeof query !== "object") return true;
  return Object.entries(query).every(([field, expected]) => {
    if (expected === undefined) return true;
    return matchCondition(row?.[field], expected);
  });
}

function sortRows(rows, sortField) {
  if (!sortField) return rows;
  const desc = sortField.startsWith("-");
  const key = desc ? sortField.slice(1) : sortField;
  return [...rows].sort((a, b) => {
    const av = a?.[key] ?? "";
    const bv = b?.[key] ?? "";
    if (av === bv) return 0;
    const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
    return desc ? -cmp : cmp;
  });
}

async function ensureSchemaAndOwner(p) {
  if (initialized) return;
  await p.query(`
    CREATE TABLE IF NOT EXISTS medicapp_records (
      entity TEXT NOT NULL,
      id TEXT NOT NULL,
      data JSONB NOT NULL,
      created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (entity, id)
    );
    CREATE INDEX IF NOT EXISTS idx_medicapp_records_entity ON medicapp_records (entity);
  `);

  // Crear primer propietario únicamente si se configuran OWNER_EMAIL y OWNER_PASSWORD y no hay admin
  const ownerEmail = String(process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const ownerPassword = String(process.env.OWNER_PASSWORD || "");
  if (ownerEmail && ownerPassword) {
    const { rows } = await p.query(
      `SELECT id FROM medicapp_records WHERE entity = 'User' AND data->>'role' = 'admin' LIMIT 1`
    );
    if (rows.length === 0) {
      const now = new Date().toISOString();
      const ownerId = "local-admin";
      const owner = {
        id: ownerId,
        email: ownerEmail,
        password_hash: hashPassword(ownerPassword),
        full_name: "Propietario Saluxen",
        role: "admin",
        cargo: "Administrador",
        centro_id: "",
        activo: true,
        created_date: now,
        updated_date: now,
      };
      await p.query(
        `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
         VALUES ('User', $1, $2::jsonb, NOW(), NOW())
         ON CONFLICT (entity, id) DO NOTHING`,
        [ownerId, JSON.stringify(owner)]
      );
    }
  }

  // Sembrar CIE-10 si la tabla está vacía
  const cieCheck = await p.query(`SELECT COUNT(*)::int AS cnt FROM medicapp_records WHERE entity = 'Cie10'`);
  if ((cieCheck.rows[0]?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    const cie10 = [
      ["J00", "Rinofaringitis aguda (resfriado común)"],
      ["J06.9", "Infección aguda de las vías respiratorias superiores"],
      ["I10", "Hipertensión esencial (primaria)"],
      ["E11.9", "Diabetes mellitus tipo 2, sin complicaciones"],
      ["K29.7", "Gastritis, no especificada"],
      ["M54.5", "Lumbago no especificado"],
      ["N39.0", "Infección de vías urinarias, sitio no especificado"],
      ["R51", "Cefalea"],
      ["A09", "Diarrea y gastroenteritis de presunto origen infeccioso"],
      ["L20.9", "Dermatitis atópica, no especificada"],
      ["Z00.0", "Examen médico general"],
      ["Z34.9", "Supervisión de embarazo normal, no especificado"],
    ];
    for (let i = 0; i < cie10.length; i++) {
      const [codigo, descripcion] = cie10[i];
      await p.query(
        `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
         VALUES ('Cie10', $1, $2::jsonb, NOW(), NOW())
         ON CONFLICT (entity, id) DO NOTHING`,
        [`cie10_${i + 1}`, JSON.stringify({ id: `cie10_${i + 1}`, codigo, descripcion, created_date: now })]
      );
    }
  }

  initialized = true;
}

async function readAll(p, entity) {
  const { rows } = await p.query(
    `SELECT data FROM medicapp_records WHERE entity = $1 ORDER BY created_date ASC`,
    [entity]
  );
  return rows.map((r) => r.data);
}

async function readById(p, entity, id) {
  const { rows } = await p.query(
    `SELECT data FROM medicapp_records WHERE entity = $1 AND id = $2 LIMIT 1`,
    [entity, String(id)]
  );
  return rows[0]?.data ?? null;
}

function getClientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

function sanitizeOut(entity, item) {
  if (entity === "User") return sanitizeUser(item);
  if (entity === "ConfiguracionWhatsApp" && item) {
    // Las claves de WhatsApp nunca salen del servidor
    const copy = { ...item };
    if (copy.token) copy.token = String(copy.token).startsWith("EAA") ? "EAA" + MASK : MASK;
    if (copy.bridge_key) copy.bridge_key = MASK;
    return copy;
  }
  return item;
}

const MASK = "••••••••";
const PROTECTED_CENTRO = ["id", "modulo", "estado", "mensualidad", "fecha_alta", "admin_email", "demo_codigo", "demo_activo", "especialidades", "todas_especialidades"];

// Descarta del cambio lo que este usuario no debe sobrescribir
function cleanInput(entity, input, user) {
  const out = { ...(input || {}) };
  if (entity === "ConfiguracionWhatsApp") {
    for (const k of ["token", "bridge_key"]) if (String(out[k] || "").includes("•")) delete out[k];
  }
  if (user.role !== "admin") {
    delete out.centro_id;
    if (entity === "Centro") {
      for (const k of PROTECTED_CENTRO) delete out[k];
      const puedeEditar = user.cargo === "Administrador" || (user.permisos || []).includes("ajustes");
      if (!puedeEditar) for (const k of Object.keys(out)) if (k !== "precios_procedimientos") delete out[k];
    }
  }
  return out;
}

export default async function handler(req, res) {
  const dbUrl = getDbUrl();
  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      configured: Boolean(dbUrl),
      env: process.env.VERCEL_ENV || "unknown",
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
      hasPostgresUrl: Boolean(process.env.POSTGRES_URL),
      hasPgHost: Boolean(process.env.PGHOST),
    });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const p = getPool();
  if (!p) {
    return res.status(503).json({ ok: false, configured: false, error: "Base de datos no configurada." });
  }

  try {
    await ensureSchemaAndOwner(p);
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const {
      action,
      entity,
      id,
      query,
      sort,
      limit,
      data,
      patch,
      items,
      groupBy,
      sum,
      identifier,
      password,
      currentPassword,
      newPassword,
      targetUserId,
    } = body;

    if (action === "ping") {
      return res.status(200).json({ ok: true, configured: true });
    }

    if (action === "logout") {
      clearSessionCookie(res, req);
      return res.status(200).json({ ok: true });
    }

    if (action === "register") {
      return res.status(403).json({ error: "Registro público deshabilitado. Solicita acceso al administrador." });
    }

    if (action === "login") {
      const clean = String(identifier || "").trim().toLowerCase();
      const pwd = String(password || "");
      if (!clean) return res.status(400).json({ error: "Ingrese su correo o usuario." });
      if (!pwd) return res.status(400).json({ error: "Ingrese su contraseña." });

      const rateKey = `${getClientIp(req)}:${clean}`;
      const rl = checkLoginRateLimit(rateKey);
      if (!rl.allowed) {
        return res.status(429).json({
          error: `Demasiados intentos fallidos. Intenta de nuevo en ${Math.ceil(rl.retryAfterSec / 60)} minutos.`,
        });
      }

      const users = await readAll(p, "User");
      const user = users.find(
        (u) =>
          String(u.email || "").toLowerCase() === clean ||
          String(u.username || "").toLowerCase() === clean
      );
      const storedHash = user?.password_hash || user?.password || "";
      if (!user || !storedHash || !verifyPassword(pwd, storedHash)) {
        recordLoginFailure(rateKey);
        return res.status(401).json({ error: "Correo o contraseña incorrectos." });
      }

      if (user.activo === false) {
        return res.status(403).json({ error: "Usuario suspendido. Contacte al administrador." });
      }

      if (user.role !== "admin" && user.centro_id) {
        const centro = await readById(p, "Centro", user.centro_id);
        if (centro?.estado === "Suspendido") {
          return res.status(403).json({ error: "Este centro está suspendido. Contacte al propietario." });
        }
      }

      clearLoginFailures(rateKey);

      // Migración automática de clave en texto plano a bcrypt
      if (!isBcryptHash(storedHash) || user.password) {
        const updatedUser = { ...user, password_hash: hashPassword(pwd), updated_date: new Date().toISOString() };
        delete updatedUser.password;
        await p.query(
          `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'User' AND id = $1`,
          [user.id, JSON.stringify(updatedUser)]
        );
      }

      const token = signSessionToken(user);
      setSessionCookie(res, req, token);
      return res.status(200).json({ user: sanitizeUser(user) });
    }

    // A partir de aquí, todas las acciones requieren sesión válida
    const session = getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: "Sesión no iniciada o expirada." });
    }
    const sessionUser = await readById(p, "User", session.sub);
    if (!sessionUser || sessionUser.activo === false) {
      clearSessionCookie(res, req);
      return res.status(401).json({ error: "Sesión inválida." });
    }
    if (sessionUser.role !== "admin" && sessionUser.centro_id) {
      const centro = await readById(p, "Centro", sessionUser.centro_id);
      if (centro?.estado === "Suspendido") {
        return res.status(403).json({ error: "Centro suspendido." });
      }
    }

    if (action === "me") {
      return res.status(200).json({ user: sanitizeUser(sessionUser) });
    }

    if (action === "changePassword") {
      const targetId = targetUserId || sessionUser.id;
      const np = String(newPassword || "");
      if (np.length < 6) {
        return res.status(400).json({ error: "La nueva contraseña debe tener al menos 6 caracteres." });
      }
      const target = await readById(p, "User", targetId);
      if (!target) return res.status(404).json({ error: "Usuario no encontrado." });

      const esPropietario = sessionUser.role === "admin";
      const esAdminCentroMismoCentro =
        sessionUser.cargo === "Administrador" &&
        sessionUser.centro_id &&
        target.centro_id === sessionUser.centro_id &&
        target.role !== "admin";
      const esMismoUsuario = target.id === sessionUser.id;

      if (!esMismoUsuario && !esPropietario && !esAdminCentroMismoCentro) {
        return res.status(403).json({ error: "No tienes permiso para cambiar esta contraseña." });
      }

      if (esMismoUsuario && !esPropietario) {
        const stored = target.password_hash || target.password || "";
        if (!verifyPassword(currentPassword, stored)) {
          return res.status(400).json({ error: "La contraseña actual es incorrecta." });
        }
      }

      const nextUser = {
        ...target,
        password_hash: hashPassword(np),
        updated_date: new Date().toISOString(),
      };
      delete nextUser.password;
      await p.query(
        `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'User' AND id = $1`,
        [target.id, JSON.stringify(nextUser)]
      );
      return res.status(200).json({ ok: true, user: sanitizeUser(nextUser) });
    }

    if (action === "migratePasswords") {
      if (sessionUser.role !== "admin") {
        return res.status(403).json({ error: "Solo el propietario puede migrar contraseñas." });
      }
      const users = await readAll(p, "User");
      let migrated = 0;
      for (const u of users) {
        if (u.password && !u.password_hash) {
          const nextU = {
            ...u,
            password_hash: isBcryptHash(u.password) ? u.password : hashPassword(u.password),
            updated_date: new Date().toISOString(),
          };
          delete nextU.password;
          await p.query(
            `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'User' AND id = $1`,
            [u.id, JSON.stringify(nextU)]
          );
          migrated += 1;
        }
      }
      return res.status(200).json({ ok: true, migrated });
    }

    if (!entity || !ALLOWED_ENTITIES.has(entity)) {
      return res.status(400).json({ error: "Entidad no permitida." });
    }

    // Gestión de usuarios (User)
    if (entity === "User") {
      const esPropietario = sessionUser.role === "admin";
      const esAdminCentro = sessionUser.cargo === "Administrador" && Boolean(sessionUser.centro_id);
      if (!esPropietario && !esAdminCentro) {
        if (action === "get" && String(id) === sessionUser.id) {
          return res.status(200).json({ item: sanitizeUser(sessionUser) });
        }
        return res.status(403).json({ error: "Sin permisos sobre usuarios." });
      }

      if (action === "list" || action === "filter") {
        const all = await readAll(p, "User");
        const scoped = esPropietario ? all : all.filter((u) => u.centro_id === sessionUser.centro_id);
        const filtered = query ? scoped.filter((r) => matchesQuery(r, query)) : scoped;
        const sorted = sortRows(filtered, sort);
        const out = typeof limit === "number" ? sorted.slice(0, limit) : sorted;
        return res.status(200).json({ items: out.map(sanitizeUser), total: sorted.length });
      }

      if (action === "get") {
        const target = await readById(p, "User", id);
        if (!target) return res.status(200).json({ item: null });
        if (!esPropietario && target.centro_id !== sessionUser.centro_id) {
          return res.status(403).json({ error: "Acceso denegado." });
        }
        return res.status(200).json({ item: sanitizeUser(target) });
      }

      if (action === "create") {
        const email = String(data?.email || "").trim().toLowerCase();
        if (!email) return res.status(400).json({ error: "El correo es obligatorio." });
        const all = await readAll(p, "User");
        if (all.some((u) => String(u.email || "").toLowerCase() === email)) {
          return res.status(409).json({ error: "Ya existe un usuario con ese correo." });
        }
        const rawPwd = String(data?.password || "");
        if (rawPwd.length < 6) {
          return res.status(400).json({ error: "La contraseña inicial debe tener al menos 6 caracteres." });
        }
        const now = new Date().toISOString();
        const record = {
          ...(data || {}),
          id: data?.id || randomUUID(),
          email,
          role: esPropietario && data?.role === "admin" ? "admin" : "user",
          centro_id: esPropietario ? (data?.centro_id ?? "") : sessionUser.centro_id,
          activo: data?.activo !== false,
          password_hash: hashPassword(rawPwd),
          created_date: now,
          updated_date: now,
        };
        delete record.password;
        await p.query(
          `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
           VALUES ('User', $1, $2::jsonb, NOW(), NOW())`,
          [record.id, JSON.stringify(record)]
        );
        return res.status(200).json({ item: sanitizeUser(record) });
      }

      if (action === "update") {
        const existing = await readById(p, "User", id);
        if (!existing) return res.status(200).json({ item: null });
        if (!esPropietario && (existing.centro_id !== sessionUser.centro_id || existing.role === "admin")) {
          return res.status(403).json({ error: "Sin permisos para editar este usuario." });
        }
        const cleanPatch = { ...(patch || {}) };
        if (!esPropietario) {
          delete cleanPatch.role;
          delete cleanPatch.centro_id;
        }
        if (cleanPatch.email) cleanPatch.email = String(cleanPatch.email).trim().toLowerCase();
        if (cleanPatch.password) {
          cleanPatch.password_hash = hashPassword(cleanPatch.password);
          delete cleanPatch.password;
        }
        const updated = { ...existing, ...cleanPatch, updated_date: new Date().toISOString() };
        delete updated.password;
        await p.query(
          `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'User' AND id = $1`,
          [String(id), JSON.stringify(updated)]
        );
        return res.status(200).json({ item: sanitizeUser(updated) });
      }

      if (action === "delete") {
        const existing = await readById(p, "User", id);
        if (!existing) return res.status(200).json({ deleted: false, id });
        if (existing.id === sessionUser.id || existing.role === "admin") {
          return res.status(403).json({ error: "No se puede eliminar esta cuenta." });
        }
        if (!esPropietario && existing.centro_id !== sessionUser.centro_id) {
          return res.status(403).json({ error: "Sin permisos." });
        }
        const result = await p.query(`DELETE FROM medicapp_records WHERE entity = 'User' AND id = $1`, [String(id)]);
        return res.status(200).json({ deleted: result.rowCount > 0, id });
      }

      return res.status(400).json({ error: "Acción no soportada para User." });
    }

    // Resto de entidades: verificar permiso de módulo/cargo
    if (!hasFeaturePermission(sessionUser, entity, action)) {
      // Las pantallas cruzan datos de varios módulos: sin permiso, la lectura llega vacía y no bloquea la tarea
      if (!isOwnerOnly(entity)) {
        if (action === "list" || action === "filter") return res.status(200).json({ items: [], total: 0 });
        if (action === "get") return res.status(200).json({ item: null });
        if (action === "count") return res.status(200).json({ count: 0 });
        if (action === "aggregate") return res.status(200).json({ rows: [] });
      }
      return res.status(403).json({
        error: `No tienes permiso para realizar esta acción (${action} ${entity}, sesión: ${sessionUser.email || sessionUser.id}, cargo: ${sessionUser.cargo || "sin cargo"}).`,
      });
    }

    const forceCentro = sessionUser.role !== "admin";

    if (action === "list") {
      const all = await readAll(p, entity);
      const visible = all.filter((r) => rowVisibleForUser(entity, r, sessionUser));
      const sorted = sortRows(visible, sort);
      const out = typeof limit === "number" ? sorted.slice(0, limit) : sorted;
      return res.status(200).json({ items: out.map((r) => sanitizeOut(entity, r)), total: sorted.length });
    }

    if (action === "filter") {
      const safeQuery = { ...(query || {}) };
      if (forceCentro && !GLOBAL_ENTITIES.has(entity) && entity !== "Centro") {
        safeQuery.centro_id = sessionUser.centro_id;
      }
      const all = await readAll(p, entity);
      const filtered = all.filter((r) => rowVisibleForUser(entity, r, sessionUser) && matchesQuery(r, safeQuery));
      const sorted = sortRows(filtered, sort);
      const out = typeof limit === "number" ? sorted.slice(0, limit) : sorted;
      return res.status(200).json({ items: out.map((r) => sanitizeOut(entity, r)), total: sorted.length });
    }

    if (action === "get") {
      const row = await readById(p, entity, id);
      if (!row) return res.status(200).json({ item: null });
      if (!rowVisibleForUser(entity, row, sessionUser)) {
        return res.status(403).json({ error: "Acceso denegado." });
      }
      return res.status(200).json({ item: sanitizeOut(entity, row) });
    }

    if (action === "count") {
      const safeQuery = { ...(query || {}) };
      if (forceCentro && !GLOBAL_ENTITIES.has(entity) && entity !== "Centro") {
        safeQuery.centro_id = sessionUser.centro_id;
      }
      const all = await readAll(p, entity);
      const visible = all.filter((r) => rowVisibleForUser(entity, r, sessionUser));
      const count = query ? visible.filter((r) => matchesQuery(r, safeQuery)).length : visible.length;
      return res.status(200).json({ count });
    }

    if (action === "aggregate") {
      const safeQuery = { ...(query || {}) };
      if (forceCentro && !GLOBAL_ENTITIES.has(entity) && entity !== "Centro") {
        safeQuery.centro_id = sessionUser.centro_id;
      }
      const all = await readAll(p, entity);
      const rows = all.filter((r) => rowVisibleForUser(entity, r, sessionUser) && matchesQuery(r, safeQuery));
      const sumFields = Array.isArray(sum) ? sum : [];
      if (!groupBy) {
        const result = { count: rows.length };
        for (const f of sumFields) result[`sum_${f}`] = rows.reduce((a, r) => a + (Number(r?.[f]) || 0), 0);
        return res.status(200).json({ rows: [result] });
      }
      const groups = new Map();
      for (const row of rows) {
        const key = row?.[groupBy] ?? "";
        if (!groups.has(key)) {
          const entry = { [groupBy]: key, count: 0 };
          for (const f of sumFields) entry[`sum_${f}`] = 0;
          groups.set(key, entry);
        }
        const entry = groups.get(key);
        entry.count += 1;
        for (const f of sumFields) entry[`sum_${f}`] += Number(row?.[f]) || 0;
      }
      return res.status(200).json({ rows: Array.from(groups.values()) });
    }

    if (action === "create" || action === "bulkCreate") {
      const now = new Date().toISOString();
      const incoming = action === "create" ? [data] : items || [];
      const records = [];
      for (const item of incoming) {
        const record = {
          ...cleanInput(entity, item, sessionUser),
          id: item?.id || randomUUID(),
          created_date: item?.created_date || now,
          updated_date: now,
        };
        if (forceCentro) record.centro_id = sessionUser.centro_id;
        const previous = await readById(p, entity, record.id);
        if (previous && !rowVisibleForUser(entity, previous, sessionUser)) {
          return res.status(403).json({ error: "Acceso denegado." });
        }
        records.push(record);
      }
      for (const record of records) {
        await p.query(
          `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
           VALUES ($1, $2, $3::jsonb, NOW(), NOW())
           ON CONFLICT (entity, id) DO UPDATE SET data = EXCLUDED.data, updated_date = NOW()`,
          [entity, record.id, JSON.stringify(record)]
        );
      }
      const out = records.map((r) => sanitizeOut(entity, r));
      return res.status(200).json(action === "create" ? { item: out[0] } : { items: out });
    }

    if (action === "update") {
      const existing = await readById(p, entity, id);
      if (!existing) return res.status(200).json({ item: null });
      if (!rowVisibleForUser(entity, existing, sessionUser)) {
        return res.status(403).json({ error: "Acceso denegado." });
      }
      const safePatch = cleanInput(entity, patch, sessionUser);
      const updated = { ...existing, ...safePatch, updated_date: new Date().toISOString() };
      await p.query(
        `UPDATE medicapp_records SET data = $3::jsonb, updated_date = NOW() WHERE entity = $1 AND id = $2`,
        [entity, String(id), JSON.stringify(updated)]
      );
      return res.status(200).json({ item: sanitizeOut(entity, updated) });
    }

    if (action === "updateMany") {
      const all = await readAll(p, entity);
      let count = 0;
      const now = new Date().toISOString();
      const safePatch = cleanInput(entity, patch, sessionUser);
      for (const row of all) {
        if (!rowVisibleForUser(entity, row, sessionUser) || !matchesQuery(row, query)) continue;
        count += 1;
        const updated = { ...row, ...safePatch, updated_date: now };
        await p.query(
          `UPDATE medicapp_records SET data = $3::jsonb, updated_date = NOW() WHERE entity = $1 AND id = $2`,
          [entity, row.id, JSON.stringify(updated)]
        );
      }
      return res.status(200).json({ count });
    }

    if (action === "delete") {
      const existing = await readById(p, entity, id);
      if (!existing) return res.status(200).json({ deleted: false, id });
      if (!rowVisibleForUser(entity, existing, sessionUser)) {
        return res.status(403).json({ error: "Acceso denegado." });
      }
      const result = await p.query(
        `DELETE FROM medicapp_records WHERE entity = $1 AND id = $2`,
        [entity, String(id)]
      );
      return res.status(200).json({ deleted: result.rowCount > 0, id });
    }

    if (action === "deleteMany") {
      const all = await readAll(p, entity);
      let deletedCount = 0;
      for (const row of all) {
        if (!rowVisibleForUser(entity, row, sessionUser) || !matchesQuery(row, query)) continue;
        await p.query(`DELETE FROM medicapp_records WHERE entity = $1 AND id = $2`, [entity, row.id]);
        deletedCount += 1;
      }
      return res.status(200).json({ deletedCount });
    }

    return res.status(400).json({ error: "Acción no válida." });
  } catch {
    return res.status(500).json({ error: "Error interno del servidor." });
  }
}
