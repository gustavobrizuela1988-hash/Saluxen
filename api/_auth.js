import { createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

export const SESSION_COOKIE = "saluxen_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 dias

// Rate limit en memoria para login (por IP + identificador)
const loginAttempts = new Map();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

export function checkLoginRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    return { allowed: true };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((WINDOW_MS - (now - entry.firstAt)) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(key) {
  loginAttempts.delete(key);
}

function getSessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET no configurado en producción");
  }
  return "dev-only-saluxen-secret-change-me";
}

function b64urlEncode(str) {
  return Buffer.from(str, "utf8").toString("base64url");
}

function b64urlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

export function signSessionToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    role: user.role || "user",
    cargo: user.cargo || "",
    centro_id: user.centro_id || "",
    iat: now,
    exp: now + SESSION_TTL_SEC,
  };
  const data = b64urlEncode(JSON.stringify(payload));
  const sig = createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  try {
    const expected = createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(b64urlDecode(data));
    if (!payload?.sub || !payload?.exp) return null;
    if (Math.floor(Date.now() / 1000) > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  return verifySessionToken(token);
}

export function setSessionCookie(res, req, token) {
  const isHttps =
    req.headers?.["x-forwarded-proto"] === "https" ||
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SEC}`,
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(res, req) {
  const isHttps =
    req.headers?.["x-forwarded-proto"] === "https" ||
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttps) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function isBcryptHash(val) {
  return typeof val === "string" && /^\$2[aby]\$\d{2}\$/.test(val);
}

export function hashPassword(plain) {
  return bcrypt.hashSync(String(plain), 10);
}

export function verifyPassword(plain, stored) {
  if (!plain || !stored) return false;
  if (isBcryptHash(stored)) {
    return bcrypt.compareSync(String(plain), stored);
  }
  return String(plain) === String(stored);
}

export function sanitizeUser(u) {
  if (!u || typeof u !== "object") return u;
  const copy = { ...u };
  delete copy.password;
  delete copy.password_hash;
  return copy;
}

export const ALLOWED_ENTITIES = new Set([
  "Centro",
  "User",
  "Medico",
  "Paciente",
  "Consulta",
  "Cita",
  "Orden",
  "Tratamiento",
  "Movimiento",
  "Configuracion",
  "Especialidad",
  "ServicioClinico",
  "RecursoClinico",
  "Consentimiento",
  "PlantillaConsentimiento",
  "ConsentimientoFirmado",
  "PaqueteCliente",
  "Inventario",
  "Tarifa",
  "AsistenciaPersonal",
  "NutricionHistoria",
  "NutricionAntropometria",
  "NutricionPlan",
  "NutricionCheckin",
  "EscalaAplicada",
  "AdjuntoClinico",
  "Auditoria",
  "Lead",
  "Demo",
  "PagoSaas",
  "Ticket",
  "PlanSaas",
  "MaterialQuirurgico",
  "Cie10",
  "ChatClinica",
  "WhatsAppMensaje",
  "Antropometria",
  "AutomatizacionSaaS",
  "CartaAval",
  "CheckinNutricion",
  "ConfiguracionSaas",
  "ConfiguracionWhatsApp",
  "ConsentimientoPlantilla",
  "GiftCard",
  "InventarioItem",
  "LeadMedico",
  "LogAutomatizacion",
  "Membresia",
  "PagoCliente",
  "Plan",
  "Recordatorio",
  "ReglaContraindicacion",
  "Seguimiento",
]);

export const GLOBAL_ENTITIES = new Set(["Cie10", "PlanSaas", "Plan"]);
const OWNER_ONLY_ENTITIES = new Set([
  "Lead", "Demo", "PagoSaas", "PlanSaas", "LeadMedico", "PagoCliente",
  "AutomatizacionSaaS", "ConfiguracionSaas", "ConfiguracionWhatsApp",
]);

const PERMISOS_POR_CARGO_SRV = {
  Administrador: new Set(["panel", "pacientes", "consultas", "agenda", "recordatorios", "ordenes", "tratamientos", "finanzas", "reportes", "materiales"]),
  "Médico": new Set(["panel", "pacientes", "consultas", "agenda", "recordatorios", "ordenes", "tratamientos", "materiales"]),
  Nutricionista: new Set(["panel", "pacientes", "consultas", "agenda", "tratamientos"]),
  "Recepción": new Set(["panel", "pacientes", "agenda", "recordatorios"]),
  "Enfermería": new Set(["panel", "pacientes", "consultas", "agenda", "recordatorios"]),
  "Facturación": new Set(["panel", "pacientes", "finanzas", "tratamientos", "reportes"]),
  Laboratorio: new Set(["panel", "pacientes", "ordenes"]),
  "Imágenes": new Set(["panel", "pacientes", "ordenes"]),
  Otro: new Set(["panel", "pacientes", "agenda"]),
};

// Cualquiera de estos permisos habilita el dato: al atender se crean récipes, tratamientos, citas y cobros
const ENTITY_FEATURE = {
  Paciente: "pacientes",
  Consulta: "consultas",
  EscalaAplicada: "consultas",
  AdjuntoClinico: "consultas",
  Cita: ["agenda", "consultas"],
  Orden: ["ordenes", "consultas"],
  Tratamiento: ["tratamientos", "consultas"],
  Movimiento: ["finanzas", "consultas", "agenda"],
  Tarifa: "finanzas",
  Inventario: "finanzas",
  MaterialQuirurgico: "materiales",
  ChatClinica: "recordatorios",
  WhatsAppMensaje: "recordatorios",
  Recordatorio: "recordatorios",
  Seguimiento: "recordatorios",
  LogAutomatizacion: "recordatorios",
  Antropometria: "consultas",
  CheckinNutricion: "consultas",
  CartaAval: "finanzas",
  GiftCard: "finanzas",
  Membresia: "finanzas",
};

// Escritura en datos de configuración: basta con tener uno de estos permisos
const CONFIG_FEATURES = {
  Configuracion: ["ajustes", "finanzas"],
  Especialidad: ["especialidades", "ajustes"],
  Medico: ["medicos"],
  ServicioClinico: ["ajustes"],
  RecursoClinico: ["ajustes"],
};

export const isOwnerOnly = (entity) => OWNER_ONLY_ENTITIES.has(entity);

export function hasFeaturePermission(user, entity, action) {
  if (!user) return false;
  if (user.role === "admin") return true;
  // Los datos de la plataforma son solo del propietario, tampoco del administrador de un centro
  if (OWNER_ONLY_ENTITIES.has(entity)) return false;

  // Configuracion, Especialidad, Medico, ServicioClinico, RecursoClinico: lectura permitida al personal del centro
  const isWrite = ["create", "bulkCreate", "update", "updateMany", "delete", "deleteMany"].includes(action);
  if (GLOBAL_ENTITIES.has(entity)) return !isWrite;
  if (user.cargo === "Administrador") {
    // Un centro puede editar su ficha, pero no crear ni borrar centros
    return entity !== "Centro" || !isWrite || action === "update";
  }
  if (entity === "User") return false;
  const userPerms = Array.isArray(user.permisos) && user.permisos.length > 0
    ? new Set(user.permisos)
    : (PERMISOS_POR_CARGO_SRV[user.cargo] || new Set(["panel"]));
  // El personal solo puede actualizar la ficha del centro (cleanInput limita los campos)
  if (entity === "Centro") return !isWrite || action === "update";
  if (entity === "AsistenciaPersonal") return true;
  const requiere = CONFIG_FEATURES[entity];
  if (requiere) return !isWrite || requiere.some((f) => userPerms.has(f));

  const feat = ENTITY_FEATURE[entity];
  if (!feat) return true;
  return [].concat(feat).some((f) => userPerms.has(f));
}

export function isProfessionalScoped(user) {
  if (!user) return false;
  if (user.role === "admin" || user.cargo === "Administrador") return false;
  return user.cargo === "Médico" || user.cargo === "Nutricionista";
}

export function rowVisibleForUser(entity, row, user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (GLOBAL_ENTITIES.has(entity)) return true;
  if (entity === "Centro") return row?.id === user.centro_id;
  if (row?.centro_id !== user.centro_id) return false;
  if (!isProfessionalScoped(user)) return true;

  const myId = user.medico_id || "";
  const myName = String(user.full_name || "").trim().toLowerCase();
  if (entity === "Medico") {
    return myId ? row.id === myId : String(row.nombre_completo || "").trim().toLowerCase() === myName;
  }
  if (["Consulta", "Cita", "Tratamiento", "Movimiento"].includes(entity)) {
    if (myId && row.medico_id) return row.medico_id === myId;
    if (row.medico_nombre && myName) return String(row.medico_nombre).trim().toLowerCase() === myName;
    return true;
  }
  return true;
}
