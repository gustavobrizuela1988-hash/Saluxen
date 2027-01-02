import { aplicarAlcance } from "@/lib/alcance";
const STORAGE_PREFIX = "medicapp_local_db_v1:";
const AUTH_KEY = "medicapp_local_auth_v1";
const SEED_KEY = "medicapp_local_seeded_v2";

const isBrowser = typeof window !== "undefined" && typeof window.localStorage !== "undefined";
const memoryStore = new Map();

const SPA_PURGED_KEY = "saluxen_spa_purged_v1";
let cloudProbePromise = null;

function purgeSpaLocalStorageOnce() {
  if (!isBrowser) return;
  try {
    if (window.localStorage.getItem(SPA_PURGED_KEY)) return;
    const spaRe = /\b(spa|est[eé]tica|cosmiat|masoterap|esteticista|medspa|aluminum\s*spa)\b/i;
    const exactSpaEntities = ["AnamnesisEstetica", "MapaCorporal", "GaleriaEstetica", "Cabina", "ZonaHumeda"];
    for (const ent of exactSpaEntities) {
      window.localStorage.removeItem(STORAGE_PREFIX + ent);
    }
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(STORAGE_PREFIX));
    for (const key of keys) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const rows = JSON.parse(raw);
      if (!Array.isArray(rows)) continue;
      const filtered = rows.filter((r) => {
        if (!r || typeof r !== "object") return true;
        if (r.tipo_centro === "spa") return false;
        const txt = [r.nombre, r.especialidad, r.especialidad_principal, r.cargo, r.area, r.titulo, r.categoria]
          .filter(Boolean)
          .join(" ");
        return !spaRe.test(txt);
      });
      if (filtered.length !== rows.length) {
        window.localStorage.setItem(key, JSON.stringify(filtered));
      }
    }
    window.localStorage.setItem(SPA_PURGED_KEY, "1");
  } catch {
    // Ignore local purge errors
  }
}

purgeSpaLocalStorageOnce();

async function isCloudEnabled() {
  if (!isBrowser) return false;
  if (!cloudProbePromise) {
    cloudProbePromise = fetch("/api/db", { method: "GET", credentials: "include" })
      .then((r) => r.json())
      .then((d) => Boolean(d?.configured))
      .catch(() => false);
  }
  return cloudProbePromise;
}

async function callCloud(payload) {
  const res = await fetch("/api/db", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data?.error || "Error de servidor"), { status: res.status });
  }
  return data;
}

function readStore(entityName) {
  const key = `${STORAGE_PREFIX}${entityName}`;
  try {
    if (isBrowser) {
      const raw = window.localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
    return memoryStore.get(key) ?? [];
  } catch {
    return [];
  }
}

function writeStore(entityName, rows) {
  const key = `${STORAGE_PREFIX}${entityName}`;
  const normalized = Array.isArray(rows) ? rows : [];
  try {
    if (isBrowser) {
      window.localStorage.setItem(key, JSON.stringify(normalized));
    } else {
      memoryStore.set(key, normalized);
    }
  } catch {
    memoryStore.set(key, normalized);
  }
}

function ensureSeedData() {
  // Sin cuentas ni claves de fábrica en el navegador
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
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

function normalizeOptions(sortOrOptions, limitMaybe) {
  if (sortOrOptions && typeof sortOrOptions === "object" && !Array.isArray(sortOrOptions)) {
    return {
      sort: sortOrOptions.sort || null,
      limit: typeof sortOrOptions.limit === "number" ? sortOrOptions.limit : undefined,
    };
  }
  return {
    sort: typeof sortOrOptions === "string" ? sortOrOptions : null,
    limit: typeof limitMaybe === "number" ? limitMaybe : undefined,
  };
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

function createEntityApi(entityName) {
  const api = {
    async list(sortOrOptions, limitMaybe) {
      const { sort, limit } = normalizeOptions(sortOrOptions, limitMaybe);
      if (await isCloudEnabled()) {
        return callCloud({ action: "list", entity: entityName, sort, limit });
      }
      ensureSeedData();
      const sorted = sortRows(readStore(entityName), sort);
      const items = typeof limit === "number" ? sorted.slice(0, limit) : sorted;
      return { items, total: sorted.length };
    },

    async filter(query = {}, sortOrOptions, limitMaybe) {
      const { sort, limit } = normalizeOptions(sortOrOptions, limitMaybe);
      if (await isCloudEnabled()) {
        return callCloud({ action: "filter", entity: entityName, query, sort, limit });
      }
      ensureSeedData();
      const filtered = readStore(entityName).filter((r) => matchesQuery(r, query));
      const sorted = sortRows(filtered, sort);
      const items = typeof limit === "number" ? sorted.slice(0, limit) : sorted;
      return { items, total: sorted.length };
    },

    async get(id) {
      if (await isCloudEnabled()) {
        const res = await callCloud({ action: "get", entity: entityName, id });
        return res.item ?? null;
      }
      ensureSeedData();
      return readStore(entityName).find((r) => r.id === id) ?? null;
    },

    async count(query) {
      if (await isCloudEnabled()) {
        const res = await callCloud({ action: "count", entity: entityName, query });
        return res.count ?? 0;
      }
      ensureSeedData();
      const rows = readStore(entityName);
      return query ? rows.filter((r) => matchesQuery(r, query)).length : rows.length;
    },

    async aggregate({ query = {}, groupBy, sum = [] } = {}) {
      if (await isCloudEnabled()) {
        return callCloud({ action: "aggregate", entity: entityName, query, groupBy, sum });
      }
      ensureSeedData();
      const rows = readStore(entityName).filter((r) => matchesQuery(r, query));
      if (!groupBy) {
        const result = { count: rows.length };
        for (const field of sum) {
          result[`sum_${field}`] = rows.reduce((acc, r) => acc + (Number(r?.[field]) || 0), 0);
        }
        return { rows: [result] };
      }
      const groups = new Map();
      for (const row of rows) {
        const key = row?.[groupBy] ?? "";
        if (!groups.has(key)) {
          const entry = { [groupBy]: key, count: 0 };
          for (const field of sum) entry[`sum_${field}`] = 0;
          groups.set(key, entry);
        }
        const entry = groups.get(key);
        entry.count += 1;
        for (const field of sum) {
          entry[`sum_${field}`] += Number(row?.[field]) || 0;
        }
      }
      return { rows: Array.from(groups.values()) };
    },

    async create(data = {}) {
      if (await isCloudEnabled()) {
        const res = await callCloud({ action: "create", entity: entityName, data });
        return res.item;
      }
      ensureSeedData();
      const now = new Date().toISOString();
      const record = {
        id: data.id || makeId(),
        created_date: data.created_date || now,
        updated_date: now,
        ...data,
      };
      const rows = readStore(entityName);
      rows.push(record);
      writeStore(entityName, rows);
      return record;
    },

    async bulkCreate(items = []) {
      if (await isCloudEnabled()) {
        const res = await callCloud({ action: "bulkCreate", entity: entityName, items });
        return res.items || [];
      }
      const created = [];
      for (const item of items) {
        created.push(await this.create(item));
      }
      return created;
    },

    async update(id, patch = {}) {
      if (await isCloudEnabled()) {
        const res = await callCloud({ action: "update", entity: entityName, id, patch });
        return res.item ?? null;
      }
      ensureSeedData();
      const rows = readStore(entityName);
      let updated = null;
      const next = rows.map((row) => {
        if (row.id !== id) return row;
        updated = { ...row, ...patch, updated_date: new Date().toISOString() };
        return updated;
      });
      writeStore(entityName, next);
      return updated;
    },

    async bulkUpdate(updates = []) {
      const results = [];
      for (const item of updates) {
        if (item?.id) results.push(await this.update(item.id, item.data ?? item));
      }
      return results;
    },

    async updateMany(query = {}, patch = {}) {
      if (await isCloudEnabled()) {
        return callCloud({ action: "updateMany", entity: entityName, query, patch });
      }
      ensureSeedData();
      const rows = readStore(entityName);
      let count = 0;
      const next = rows.map((row) => {
        if (!matchesQuery(row, query)) return row;
        count += 1;
        return { ...row, ...patch, updated_date: new Date().toISOString() };
      });
      writeStore(entityName, next);
      return { count };
    },

    async upsert(record = {}) {
      if (record.id && (await this.get(record.id))) {
        return this.update(record.id, record);
      }
      return this.create(record);
    },

    async delete(id) {
      if (await isCloudEnabled()) {
        return callCloud({ action: "delete", entity: entityName, id });
      }
      ensureSeedData();
      const rows = readStore(entityName);
      const next = rows.filter((r) => r.id !== id);
      writeStore(entityName, next);
      return { deleted: rows.length !== next.length, id };
    },

    async deleteMany(query = {}) {
      if (await isCloudEnabled()) {
        return callCloud({ action: "deleteMany", entity: entityName, query });
      }
      ensureSeedData();
      const rows = readStore(entityName);
      const remaining = rows.filter((r) => !matchesQuery(r, query));
      writeStore(entityName, remaining);
      return { deletedCount: rows.length - remaining.length };
    },

    async importEntities(rows = []) {
      return this.bulkCreate(rows);
    },
  };
  const completo = (nombre) =>
    isCloudEnabled().then((nube) => {
      if (nube) return callCloud({ action: "list", entity: nombre, limit: 1000 });
      return { items: readStore(nombre) };
    });
  const limitar = (res) => aplicarAlcance(entityName, res, readSessionUser(), completo);
  const { list, filter, create } = api;
  return {
    ...api,
    list: async (...a) => limitar(await list(...a)),
    filter: async (...a) => limitar(await filter(...a)),
    create: (data = {}) =>
      create(["Paciente", "Consulta", "Cita", "Tratamiento", "Movimiento"].includes(entityName)
        ? { creado_por: readSessionUser()?.id || "", ...data }
        : data),
  };
}

const entityCache = new Map();

const entities = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (!entityCache.has(prop)) {
        entityCache.set(prop, createEntityApi(prop));
      }
      return entityCache.get(prop);
    },
  }
);

const DEFAULT_ADMIN = {
  id: "local-admin",
  email: "admin@saluxen.com",
  full_name: "Propietario Saluxen",
  role: "admin",
  cargo: "Administrador",
  centro_id: "",
};

function readSessionUser() {
  try {
    if (!isBrowser) return null;
    const raw = window.localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && /medicapp/i.test(String(parsed.full_name || ""))) {
      parsed.full_name = String(parsed.full_name).replace(/MedicApp/gi, "Saluxen");
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSessionUser(user) {
  try {
    if (!isBrowser) return;
    if (!user) window.localStorage.removeItem(AUTH_KEY);
    else window.localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

const auth = {
  hasToken() {
    if (!isBrowser) return false;
    return Boolean(readSessionUser());
  },
  setToken() {},
  async me() {
    if (await isCloudEnabled()) {
      const res = await callCloud({ action: "me" });
      if (!res?.user) {
        writeSessionUser(null);
        throw Object.assign(new Error("Unauthorized"), { status: 401 });
      }
      writeSessionUser(res.user);
      return res.user;
    }
    const session = readSessionUser();
    if (!session) {
      throw Object.assign(new Error("Unauthorized"), { status: 401 });
    }
    return session;
  },
  async isAuthenticated() {
    try {
      await this.me();
      return true;
    } catch {
      return false;
    }
  },
  async login(credentials = {}) {
    const identifier = String(credentials.email || credentials.username || "").trim().toLowerCase();
    const password = String(credentials.password || "");
    if (!identifier) throw new Error("Ingrese su correo o usuario.");
    if (!password) throw new Error("Ingrese su contraseña.");
    if (await isCloudEnabled()) {
      const res = await callCloud({ action: "login", identifier, password });
      writeSessionUser(res.user);
      return res;
    }
    throw new Error("Servidor de autenticación no disponible.");
  },
  async loginViaEmailPassword(email, password) {
    return this.login({ email, password });
  },
  async register() {
    throw new Error("Registro público deshabilitado. Solicita acceso al administrador.");
  },
  async changePassword({ currentPassword = "", newPassword = "", targetUserId } = {}) {
    if (await isCloudEnabled()) {
      return callCloud({ action: "changePassword", currentPassword, newPassword, targetUserId });
    }
    throw new Error("Servidor no disponible.");
  },
  async verifyOtp() {
    throw new Error("Verificación no disponible.");
  },
  async resendOtp() {
    return { ok: true };
  },
  async resetPasswordRequest() {
    return { ok: true };
  },
  async resetPassword() {
    return { ok: true };
  },
  async logout(redirectUrl) {
    writeSessionUser(null);
    try {
      if (await isCloudEnabled()) {
        await callCloud({ action: "logout" });
      }
    } catch {
      // Ignore logout network errors
    }
    if (isBrowser && redirectUrl) {
      window.location.href = "/login";
    }
  },
  redirectToLogin(returnTo = "/") {
    if (!isBrowser) return;
    const url = new URL("/login", window.location.origin);
    if (returnTo) url.searchParams.set("returnTo", returnTo);
    window.location.href = url.href;
  },
  async loginWithProvider() {
    throw new Error("Inicie sesión con su correo y contraseña.");
  },
  async updateMe(patch = {}) {
    const current = await this.me();
    const next = await entities.User.update(current.id, patch);
    const merged = next || { ...current, ...patch };
    writeSessionUser(merged);
    return merged;
  },
};

const functions = {
  async invoke() {
    return { data: null };
  },
};

const integrations = {
  Core: {
    async InvokeLLM() {
      return { output: "" };
    },
    async SendEmail() {
      return { ok: true };
    },
    async UploadFile({ file } = {}) {
      if (!file) return { file_url: "" };
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ file_url: String(reader.result || "") });
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(file);
      });
    },
  },
};

export const base44 = {
  entities,
  auth,
  functions,
  integrations,
};
