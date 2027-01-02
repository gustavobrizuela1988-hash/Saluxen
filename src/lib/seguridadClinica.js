import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";

export const REGLAS_INICIALES = [
  { clave: "fiebre", nombre: "Fiebre (>37.8°C)", nivel: "roja", descripcion: "Bandera roja: requiere valoración médica prioritaria." },
  { clave: "infeccion", nombre: "Signos de infección activa", nivel: "roja", descripcion: "Bandera roja: requiere valoración médica antes de procedimientos." },
  { clave: "embarazo", nombre: "Embarazo / Lactancia", nivel: "amarilla", descripcion: "Ajustar fármacos, estudios radiológicos y planes nutricionales." },
];

export async function asegurarReglasYProtocolos() {
  const f = await filtroCentro();
  const rPage = await base44.entities.ReglaContraindicacion.filter(f, { limit: 100 });
  let reglas = rPage?.items || [];
  if (reglas.length === 0) {
    reglas = await Promise.all(
      REGLAS_INICIALES.map((r) => base44.entities.ReglaContraindicacion.create({ ...f, ...r, activa: true }))
    );
  }
  return { reglas, protocolos: [] };
}

export function evaluarContraindicaciones(paciente, reglas = [], banderasMarcadas = []) {
  const rojas = [];
  const amarillas = [];

  for (const r of reglas) {
    if (r.activa === false) continue;
    if (!banderasMarcadas.includes(r.clave)) continue;
    if (r.nivel === "roja") rojas.push(r);
    else amarillas.push(r);
  }

  const color = rojas.length > 0 ? "rojo" : amarillas.length > 0 ? "amarillo" : "verde";
  return { color, rojas, amarillas, bloqueado: rojas.length > 0 };
}

export function hayColisionHorario(citasExistentes = [], nueva, excluirId = null) {
  const toMin = (hhmm) => {
    const [h, m] = String(hhmm || "08:00").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const iniA = toMin(nueva.hora_cita);
  const durA = Math.max(15, Number(nueva.duracion_total_min || 30));
  const finA = iniA + durA;

  const delDia = (citasExistentes || []).filter(
    (c) =>
      c.id !== excluirId &&
      c.fecha_cita === nueva.fecha_cita &&
      c.estado_cita !== "Cancelada" &&
      c.estado_cita !== "Reprogramada"
  );

  for (const c of delDia) {
    const iniB = toMin(c.hora_cita);
    const finB = iniB + Math.max(15, Number(c.duracion_total_min || 30));
    const solapa = iniA < finB && finA > iniB;
    if (!solapa) continue;

    if (nueva.medico_id && c.medico_id === nueva.medico_id) {
      return `El profesional ${c.medico_nombre || ""} ya tiene una cita en ese horario (${c.hora_cita}).`;
    }
    if (nueva.equipo_id && c.equipo_id === nueva.equipo_id) {
      return `El equipo seleccionado ya está reservado en ese horario (${c.hora_cita}).`;
    }
  }
  return "";
}

export async function crearRecursoPorDefectoSiVacio() {
  const f = await filtroCentro();
  const page = await base44.entities.RecursoClinico.filter(f, { limit: 50 });
  if ((page?.items || []).length > 0) return page.items;
  const iniciales = [
    { nombre: "Consultorio 1", tipo: "Consultorio", aforo: 1, horas_uso: 0, mantenimiento_cada_horas: 200, estado: "Operativo" },
    { nombre: "Equipo de Diagnóstico / Ecógrafo", tipo: "Equipo", aforo: 1, horas_uso: 0, mantenimiento_cada_horas: 100, estado: "Operativo" },
  ];
  return Promise.all(iniciales.map(async (r) => base44.entities.RecursoClinico.create(await conCentro(r))));
}
