import { callPublic } from "@/api/publicClient";
import { base44 } from "@/api/base44Client";

const corto = (nombre) => {
  const partes = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "Paciente";
  return partes[1] ? `${partes[0]} ${partes[1][0]}.` : partes[0];
};

export async function datosDemo({ data }) {
  const codigo = String(data?.codigo || "").trim();
  if (!codigo) return null;

  let res;
  try {
    res = await callPublic({ action: "demo_info", codigo });
  } catch {
    return null;
  }
  const centro = res?.centro;
  if (!centro) return null;

  return {
    centro: {
      id: centro.id,
      nombre: centro.nombre,
      comercial: centro.nombre,
      logo_url: "",
      telefono: centro.telefono || "",
      correo: centro.correo || "",
      direccion: "",
      ciudad: centro.ciudad || "",
      tipo: "Clínica",
      color_primario: "#12736b",
      color_secundario: "#c8963e",
      responsable: centro.responsable || "",
      tasa_bcv: centro.tasa_bcv || 52,
    },
    kpis: [
      { label: "Pacientes", value: "128" },
      { label: "Consultas registradas", value: "342" },
      { label: "Próximas citas", value: "14" },
      { label: "Especialidades", value: "6" },
    ],
    citas: [
      { fecha: new Date().toISOString().slice(0, 10), hora: "09:00", paciente: "María F.", especialidad: "Medicina General", medico: "Dr. Carlos Rivas", estado: "Confirmada" },
      { fecha: new Date().toISOString().slice(0, 10), hora: "10:30", paciente: "José G.", especialidad: "Cardiología", medico: "Dra. Elena Suárez", estado: "Programada" },
    ],
    especialidades: ["Medicina General", "Pediatría", "Cardiología", "Ginecología", "Dermatología", "Nutrición"],
    medicos: [
      { nombre: "Dr. Carlos Rivas", especialidad: "Medicina General" },
      { nombre: "Dra. Elena Suárez", especialidad: "Cardiología" },
    ],
    pipeline: [
      { etapa: "Cotizado", total: 5, monto: 850 },
      { etapa: "Aprobado", total: 4, monto: 1200 },
    ],
    consultas: [
      { fecha: new Date().toISOString().slice(0, 10), paciente: "Camila D.", especialidad: "Pediatría", diagnostico: "Control de niño sano" },
    ],
  };
}

const PERSONAS = [
  ["María Fernanda Rojas", "V-18456321", "1988-04-12", "Femenino", "0414-1234567", "Penicilina"],
  ["José Gregorio Pérez", "V-14209877", "1975-09-30", "Masculino", "0424-8765432", ""],
  ["Camila Andreína Díaz", "V-27334810", "2016-02-08", "Femenino", "0412-3344556", "Polen"],
  ["Luis Alberto Marcano", "V-10987654", "1962-11-21", "Masculino", "0416-7788990", "AINEs"],
  ["Daniela Sofía Herrera", "V-24112398", "1996-06-17", "Femenino", "0426-1122334", ""],
  ["Pedro José Salazar", "V-16554321", "1982-01-05", "Masculino", "0414-5566778", "Mariscos"],
  ["Ana Isabel Contreras", "V-19887234", "1990-08-23", "Femenino", "0412-9988776", ""],
  ["Andrés Felipe Bravo", "V-25443210", "2001-03-14", "Masculino", "0424-2233445", "Sulfas"],
];

const DIAGNOSTICOS = [
  ["J00", "Rinofaringitis aguda"],
  ["K29.7", "Gastritis no especificada"],
  ["M54.5", "Lumbalgia"],
  ["E11.9", "Diabetes mellitus tipo 2"],
  ["I10", "Hipertensión esencial"],
  ["N39.0", "Infección de vías urinarias"],
];

const TRATAMIENTOS = [
  ["Limpieza dental y control", 120, 120, "Finalizado"],
  ["Fisioterapia lumbar (8 sesiones)", 480, 200, "En Ejecución"],
  ["Estudio y tratamiento dermatológico", 260, 0, "Aprobado"],
  ["Plan nutricional trimestral", 300, 150, "Cotizado"],
];

export async function cargarEjemploDemo({ data }) {
  const user = await base44.auth.me();
  if (user?.role !== "admin") {
    throw Object.assign(new Error("Solo el propietario puede cargar la demostración."), { status: 403 });
  }
  const centro = await base44.entities.Centro.get(data.centroId);
  if (!centro) throw new Error("Centro no encontrado.");
  const f = { centro_id: centro.id };

  const dia = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };

  const espPage = await base44.entities.Especialidad.filter(f, { sort: "orden", limit: 12 });
  let especialidades = (espPage?.items || []).map((e) => e.nombre);
  if (!especialidades.length) {
    especialidades = ["Medicina General", "Pediatría", "Ginecología"];
    await base44.entities.Especialidad.bulkCreate(
      especialidades.map((nombre, i) => ({ centro_id: centro.id, nombre, activa: true, orden: i + 1 }))
    );
  }

  const medPage = await base44.entities.Medico.filter(f, { limit: 1 });
  let medico = (medPage?.items || [])[0];
  if (!medico) {
    medico = await base44.entities.Medico.create({
      centro_id: centro.id,
      nombre_completo: "Dra. Elena Suárez",
      especialidad_principal: especialidades[0],
      colegiatura_mpps: "MPPS 108245",
      activo: true,
    });
  }

  const pacientes = await base44.entities.Paciente.bulkCreate(
    PERSONAS.map((p, i) => ({
      centro_id: centro.id,
      codigo: `DEMO-${String(i + 1).padStart(3, "0")}`,
      nombre_completo: p[0],
      cedula: p[1],
      fecha_nacimiento: p[2],
      sexo: p[3],
      telefono: p[4],
      correo: `${p[0].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).slice(0, 2).join(".")}@ejemplo.com`,
      alergias_criticas: p[5],
      activo: true,
    }))
  );

  const citas = pacientes.slice(0, 8).map((p, i) => ({
    centro_id: centro.id,
    paciente_id: p.id,
    paciente_nombre: p.nombre_completo,
    paciente_telefono: p.telefono,
    paciente_correo: p.correo,
    paciente_alergias: p.alergias_criticas,
    medico_id: medico.id,
    medico_nombre: medico.nombre_completo,
    especialidad: especialidades[i % especialidades.length],
    fecha_cita: dia(i < 2 ? 0 : i - 1),
    hora_cita: `${String(8 + i).padStart(2, "0")}:00`,
    tipo_atencion: i % 3 === 0 ? "Control" : "Consulta",
    estado_cita: i % 2 === 0 ? "Confirmada" : "Programada",
  }));

  const consultas = pacientes.slice(0, 6).map((p, i) => ({
    centro_id: centro.id,
    id_consulta: `CON-DEMO-${String(i + 1).padStart(3, "0")}`,
    fecha_consulta: dia(-(i + 1)),
    paciente_id: p.id,
    paciente_nombre: p.nombre_completo,
    paciente_cedula: p.cedula,
    paciente_alergias: p.alergias_criticas,
    medico_id: medico.id,
    medico_nombre: medico.nombre_completo,
    medico_especialidad: especialidades[i % especialidades.length],
    especialidad: especialidades[i % especialidades.length],
    tipo_atencion: "Consulta",
    motivo_consulta: "Control y evaluación",
    diagnostico_cie10: DIAGNOSTICOS[i][0],
    diagnostico_descripcion: DIAGNOSTICOS[i][1],
    plan_terapeutico: "Tratamiento sintomático y control en 15 días.",
    estado: "Finalizada",
  }));

  const tratamientos = pacientes.slice(0, 4).map((p, i) => ({
    centro_id: centro.id,
    paciente_id: p.id,
    paciente_nombre: p.nombre_completo,
    medico_nombre: medico.nombre_completo,
    especialidad: especialidades[i % especialidades.length],
    descripcion_tratamiento: TRATAMIENTOS[i][0],
    monto_total: TRATAMIENTOS[i][1],
    monto_abonado: TRATAMIENTOS[i][2],
    etapa: TRATAMIENTOS[i][3],
    fecha_inicio: dia(-(i + 3)),
  }));

  await Promise.all([
    base44.entities.Cita.bulkCreate(citas),
    base44.entities.Consulta.bulkCreate(consultas),
    base44.entities.Tratamiento.bulkCreate(tratamientos),
  ]);

  return {
    ok: true,
    pacientes: pacientes.length,
    citas: citas.length,
    consultas: consultas.length,
    tratamientos: tratamientos.length,
  };
}
