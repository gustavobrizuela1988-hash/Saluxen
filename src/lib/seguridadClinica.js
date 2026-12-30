import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";

export const REGLAS_INICIALES = [
  { clave: "fiebre", nombre: "Fiebre (>37.8°C)", nivel: "roja", descripcion: "Bandera roja: requiere valoración médica antes de cualquier procedimiento." },
  { clave: "infeccion", nombre: "Signos de infección activa (eritema, calor, pus)", nivel: "roja", descripcion: "Bandera roja: contraindicado masaje o aparatología hasta alta médica." },
  { clave: "trombosis", nombre: "Sospecha de trombosis venosa (dolor/edema unilateral en pierna)", nivel: "roja", descripcion: "Bandera roja absoluta: derivar a médico inmediatamente." },
  { clave: "seroma", nombre: "Seroma abierto / dehiscencia de herida", nivel: "roja", descripcion: "Bandera roja post-op: requiere validación médica." },
  { clave: "isotretinoina", nombre: "Uso de isotretinoína (<6 meses)", nivel: "amarilla", descripcion: "Contraindica peelings profundos, láser y microdermoabrasión." },
  { clave: "marcapasos", nombre: "Marcapasos o implantes electrónicos", nivel: "amarilla", descripcion: "Contraindica radiofrecuencia, cavitación y electroterapia." },
  { clave: "embarazo", nombre: "Embarazo / Lactancia", nivel: "amarilla", descripcion: "Evitar aparatología térmica/cavitación y ácidos fuertes." },
  { clave: "implantes_metalicos", nombre: "Implantes metálicos en zona a tratar", nivel: "amarilla", descripcion: "Evitar radiofrecuencia y electroterapia sobre el implante." },
  { clave: "fotosensibilidad", nombre: "Fotosensibilidad / fármacos fotosensibilizantes", nivel: "amarilla", descripcion: "Precaución extrema con láser y luz intensa." },
];

export const PROTOCOLOS_POSTOP_INICIALES = [
  { semana: "Semana 1–2", titulo: "Fase aguda inflamatoria", permitidas: "Drenaje linfático manual muy suave (Vodder), crioterapia localizada indirecta", prohibidas: "Presión firme, radiofrecuencia, cavitación, calor intenso" },
  { semana: "Semana 3–4", titulo: "Fase proliferativa / fibrosis inicial", permitidas: "Drenaje linfático, ultrasonido terapéutico de baja intensidad, movilización cicatriz cerrada", prohibidas: "Maderoterapia agresiva, vacío alto" },
  { semana: "Semana 5+", titulo: "Remodelación y fibrosis tardía", permitidas: "Liberación miofascial, radiofrecuencia controlada, presoterapia, maderoterapia progresiva", prohibidas: "Zonas con pérdida sensitiva sin control térmico" },
];

export async function asegurarReglasYProtocolos() {
  const f = await filtroCentro();
  const [rPage, pPage] = await Promise.all([
    base44.entities.ReglaContraindicacion.filter(f, { limit: 100 }),
    base44.entities.ProtocoloPostOp.filter(f, { limit: 50 }),
  ]);
  let reglas = rPage?.items || [];
  if (reglas.length === 0) {
    reglas = await Promise.all(
      REGLAS_INICIALES.map((r) => base44.entities.ReglaContraindicacion.create({ ...f, ...r, activa: true }))
    );
  }
  let protocolos = pPage?.items || [];
  if (protocolos.length === 0) {
    protocolos = await Promise.all(
      PROTOCOLOS_POSTOP_INICIALES.map((p) => base44.entities.ProtocoloPostOp.create({ ...f, ...p, activo: true }))
    );
  }
  return { reglas, protocolos };
}

export function evaluarContraindicaciones(paciente, reglas = [], banderasMarcadas = []) {
  const anam = paciente?.anamnesis_estetica || {};
  const rojas = [];
  const amarillas = [];

  for (const r of reglas) {
    if (r.activa === false) continue;
    const activaEnPac = Boolean(anam[r.clave]) || banderasMarcadas.includes(r.clave);
    if (!activaEnPac) continue;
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
  const durA = Math.max(15, Number(nueva.duracion_total_min || 45));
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
    const finB = iniB + Math.max(15, Number(c.duracion_total_min || 45));
    const solapa = iniA < finB && finA > iniB;
    if (!solapa) continue;

    if (nueva.medico_id && c.medico_id === nueva.medico_id) {
      return `El profesional ${c.medico_nombre || ""} ya tiene una cita en ese horario (${c.hora_cita}).`;
    }
    if (nueva.cabina_id && c.cabina_id === nueva.cabina_id) {
      return `La cabina seleccionada ya está reservada en ese horario (${c.hora_cita}).`;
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
    { nombre: "Cabina 1 (Facial / Estética)", tipo: "Cabina", aforo: 1, horas_uso: 0, mantenimiento_cada_horas: 100, estado: "Operativo" },
    { nombre: "Cabina 2 (Masoterapia / Drenaje)", tipo: "Cabina", aforo: 1, horas_uso: 0, mantenimiento_cada_horas: 100, estado: "Operativo" },
    { nombre: "Equipo Láser / Radiofrecuencia", tipo: "Equipo", aforo: 1, horas_uso: 0, mantenimiento_cada_horas: 80, estado: "Operativo" },
    { nombre: "Zona Húmeda (Sauna + Cold Plunge + Jacuzzi)", tipo: "Zona húmeda", aforo: 6, horas_uso: 0, mantenimiento_cada_horas: 50, estado: "Operativo" },
  ];
  return Promise.all(iniciales.map(async (r) => base44.entities.RecursoClinico.create(await conCentro(r))));
}
