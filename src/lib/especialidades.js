// Catálogo de especialidades que el propietario puede asignar a un centro o subcuenta.
// Al crear el centro se generan sus plantillas clínicas con esta lista.

import { base44 } from "@/api/base44Client";
import { obtenerEscalasPorEspecialidad } from "@/lib/escalasClinicas";

export const ESPECIALIDADES_BASE = [
  "Medicina General",
  "Pediatría",
  "Ginecología y Obstetricia",
  "Cardiología",
  "Dermatología",
  "Odontología",
  "Podología",
  "Traumatología",
  "Medicina Interna",
  "Neurología",
  "Oftalmología",
  "Otorrinolaringología",
  "Psicología",
  "Psiquiatría",
  "Nutrición",
  "Fisioterapia",
  "Endocrinología",
  "Gastroenterología",
  "Urología",
  "Neumología",
  "Reumatología",
  "Alergología",
  "Cirugía General",
  "Nefrología",
  "Oncología",
  "Infectología",
];

export function especialidadesDelCentro(centro) {
  if (!centro) return [];
  if (centro.todas_especialidades) return ESPECIALIDADES_BASE;
  return Array.isArray(centro.especialidades) ? centro.especialidades : [];
}

export function resumenEspecialidades(centro) {
  if (centro?.todas_especialidades) return "Todas las especialidades";
  const lista = especialidadesDelCentro(centro);
  if (lista.length === 0) return "Sin especialidades definidas";
  if (lista.length <= 3) return lista.join(" · ");
  return `${lista.slice(0, 3).join(" · ")} +${lista.length - 3}`;
}

export const CAPACIDADES_ESPECIALIDAD = [
  { id: "consentimientos", label: "Consentimientos digitales firmados" },
  { id: "contraindicaciones", label: "Semáforo de contraindicaciones y banderas rojas" },
  { id: "paquetes_membresias", label: "Paquetes de sesiones y membresías" },
  { id: "historia_dietetica", label: "Historia dietética y recordatorio 24h" },
  { id: "antropometria", label: "Antropometría avanzada e ISAK" },
  { id: "planes_alimentarios", label: "Constructor de planes alimentarios y compras" },
];

export const PLANTILLAS_ESPECIALIDAD_INICIALES = {
  Nutrición: {
    descripcion: "Historia dietética, composición corporal, antropometría ISAK y planes alimentarios personalizados.",
    capacidades: ["historia_dietetica", "antropometria", "planes_alimentarios", "paquetes_membresias"],
    campos: [
      "objetivo_nutricional|Objetivo nutricional|seleccion|Déficit calórico,Aumento muscular,Mantenimiento,Embarazo,Patología clínica,Pediatría",
      "grasa_corporal_pct|% Grasa corporal|numero",
      "masa_muscular_kg|Masa muscular (kg)|numero",
      "grasa_visceral|Grasa visceral|numero",
      "perimetro_cintura_cm|Cintura (cm)|numero",
      "perimetro_cadera_cm|Cadera (cm)|numero",
      "agua_vasos_dia|Agua (L/día)|numero",
      "actividad_fisica|Actividad física|seleccion|Sedentario,Ligera,Moderada,Intensa,Atleta",
    ],
  },
};

export const SERVICIOS_INICIALES_CATALOGO = [
  { especialidad: "Nutrición", categoria: "Consulta nutricional", nombre: "Evaluación nutricional integral + Antropometría", prep_min: 5, duracion_min: 50, limpieza_min: 5, precio: 40, recurso_tipo: "Consultorio", insumos: "" },
  { especialidad: "Nutrición", categoria: "Control", nombre: "Control nutricional + ajuste de plan", prep_min: 5, duracion_min: 30, limpieza_min: 5, precio: 25, recurso_tipo: "Consultorio", insumos: "" },
];

export async function asegurarEspecialidadCentro(centroId, nombreEspecialidad) {
  const nombre = String(nombreEspecialidad || "").trim();
  if (!nombre) return null;
  try {
    const filtro = centroId ? { centro_id: centroId, nombre } : { nombre };
    const res = await base44.entities.Especialidad.filter(filtro, { limit: 1 });
    const existente = (res?.items || [])[0];
    if (existente) return existente;
    const escalas = obtenerEscalasPorEspecialidad(nombre).map((e) => e.id);
    const tpl = PLANTILLAS_ESPECIALIDAD_INICIALES[nombre] || {};
    return await base44.entities.Especialidad.create({
      centro_id: centroId || "",
      nombre,
      descripcion: tpl.descripcion || "",
      activa: true,
      version_plantilla: 1,
      capacidades: tpl.capacidades || [],
      escalas_disponibles: escalas,
      campos: tpl.campos || [],
    });
  } catch {
    return null;
  }
}

export async function sembrarCatalogoInicialCentro(centroId) {
  const cId = centroId || "";
  await asegurarEspecialidadCentro(cId, "Nutrición");
  const existentes = await base44.entities.ServicioClinico.filter(cId ? { centro_id: cId } : {}, { limit: 200 });
  const nombresExistentes = new Set((existentes?.items || []).map((s) => `${s.especialidad}::${s.nombre}`));
  let creados = 0;
  for (let i = 0; i < SERVICIOS_INICIALES_CATALOGO.length; i++) {
    const srv = SERVICIOS_INICIALES_CATALOGO[i];
    if (nombresExistentes.has(`${srv.especialidad}::${srv.nombre}`)) continue;
    await base44.entities.ServicioClinico.create({
      ...srv,
      centro_id: cId,
      activo: true,
      orden: i + 1,
    });
    creados++;
  }
  return creados;
}
