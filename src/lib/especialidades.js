// Catálogo de especialidades que el propietario puede asignar a un centro o subcuenta.
// Al crear el centro se generan sus plantillas clínicas con esta lista.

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

import { base44 } from "@/api/base44Client";
import { obtenerEscalasPorEspecialidad } from "@/lib/escalasClinicas";

export function resumenEspecialidades(centro) {
  if (centro?.todas_especialidades) return "Todas las especialidades";
  const lista = especialidadesDelCentro(centro);
  if (lista.length === 0) return "Sin especialidades definidas";
  if (lista.length <= 3) return lista.join(" · ");
  return `${lista.slice(0, 3).join(" · ")} +${lista.length - 3}`;
}

export async function asegurarEspecialidadCentro(centroId, nombreEspecialidad) {
  const nombre = String(nombreEspecialidad || "").trim();
  if (!nombre) return null;
  try {
    const filtro = centroId ? { centro_id: centroId, nombre } : { nombre };
    const res = await base44.entities.Especialidad.filter(filtro, { limit: 1 });
    const existente = (res?.items || [])[0];
    if (existente) return existente;
    const escalas = obtenerEscalasPorEspecialidad(nombre).map((e) => e.id);
    return await base44.entities.Especialidad.create({
      centro_id: centroId || "",
      nombre,
      activa: true,
      escalas_disponibles: escalas,
      campos: [],
    });
  } catch {
    return null;
  }
}