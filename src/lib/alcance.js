// Limita lo que ve un profesional (no administrador) a sus propios registros.
// Es un filtro en el navegador: la seguridad real debe aplicarse también en el servidor (api/db.js).
const PROFESIONALES = ["Médico", "Cosmiatra", "Masoterapeuta", "Esteticista", "Nutricionista"];
const ENTIDADES = ["Paciente", "Consulta", "Cita", "Tratamiento", "Medico", "Movimiento"];
const norm = (t) => String(t || "").trim().toLowerCase();

export const esProfesionalLimitado = (u) => Boolean(u && u.role !== "admin" && PROFESIONALES.includes(u.cargo));

export async function aplicarAlcance(entidad, res, user, leer) {
  if (!esProfesionalLimitado(user) || !ENTIDADES.includes(entidad)) return res;
  const yo = norm(user.full_name);
  const mio = (r) => r.creado_por === user.id || (yo && norm(r.medico_nombre) === yo);
  const soyYo = (m) => m.usuario_id === user.id || norm(m.nombre_completo) === yo || (user.email && norm(m.correo) === norm(user.email));
  let items = res?.items || [];
  if (entidad === "Medico") items = items.filter(soyYo);
  else if (entidad === "Paciente") {
    const listas = await Promise.all(["Consulta", "Cita", "Tratamiento"].map((e) => leer(e)));
    const ids = new Set(listas.flatMap((l) => (l?.items || []).filter(mio).map((r) => r.paciente_id)));
    items = items.filter((p) => p.creado_por === user.id || ids.has(p.id));
  } else items = items.filter(mio);
  return { ...res, items, total: items.length };
}

const RUTAS = {
  pacientes: "pacientes", consultas: "consultas", agenda: "agenda", ordenes: "ordenes", tratamientos: "tratamientos",
  finanzas: "finanzas", reportes: "reportes", whatsapp: "recordatorios", recordatorios: "recordatorios", seguimiento: "recordatorios",
};
const SOLO_ADMIN = ["control-equipo", "medicos", "equipo", "especialidades", "ajustes", "perfil-consultorio"];

export function rutaPermitida(path, user, features) {
  if (!user || user.role === "admin" || user.cargo === "Administrador") return true;
  const base = path.split("/")[1] || "";
  if (SOLO_ADMIN.includes(base)) return false;
  // La bandeja de WhatsApp es la del centro: no se comparte con profesionales.
  if (base === "whatsapp" && esProfesionalLimitado(user)) return false;
  return !RUTAS[base] || features.includes(RUTAS[base]);
}
