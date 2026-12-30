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
  "Spa / Centro de Estética",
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

export const CAPACIDADES_ESPECIALIDAD = [
  { id: "mapa_corporal", label: "Mapa corporal interactivo (frontal, posterior, lateral)" },
  { id: "consentimientos", label: "Consentimientos digitales firmados" },
  { id: "galeria_antes_despues", label: "Galería antes / después" },
  { id: "protocolos_postop", label: "Protocolos postoperatorios por semana" },
  { id: "contraindicaciones", label: "Semáforo de contraindicaciones y banderas rojas" },
  { id: "cabina_multirrecurso", label: "Agenda multirrecurso y registro en cabina" },
  { id: "paquetes_membresias", label: "Paquetes de sesiones y membresías" },
  { id: "historia_dietetica", label: "Historia dietética y recordatorio 24h" },
  { id: "antropometria", label: "Antropometría avanzada e ISAK" },
  { id: "planes_alimentarios", label: "Constructor de planes alimentarios y compras" },
];

export const PLANTILLAS_ESPECIALIDAD_INICIALES = {
  "Spa / Centro de Estética": {
    descripcion: "Faciales, masoterapia clínica, drenaje linfático, aparatología, recuperación térmica y MedSpa.",
    capacidades: [
      "mapa_corporal",
      "consentimientos",
      "galeria_antes_despues",
      "protocolos_postop",
      "contraindicaciones",
      "cabina_multirrecurso",
      "paquetes_membresias",
    ],
    campos: [
      "fitzpatrick|Fototipo Fitzpatrick|seleccion|I,II,III,IV,V,VI",
      "tipo_piel|Tipo de piel|seleccion|Normal,Seca,Grasa,Mixta,Sensible",
      "presion_preferida|Presión preferida|seleccion|Suave,Media,Firme,Profunda",
      "zona_trabajada|Zona trabajada|texto",
      "intensidad_parametros|Parámetros (potencia / temperatura / ácido / min)|texto",
      "reacciones_observadas|Reacciones observadas|texto",
      "objetivo_estetico|Objetivo estético / terapéutico|texto",
    ],
  },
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
  // Faciales
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Limpieza facial profunda", prep_min: 10, duracion_min: 50, limpieza_min: 10, precio: 40, recurso_tipo: "Cabina", insumos: "Gel limpiador, tónico, mascarilla calmante" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Peeling químico / enzimático", prep_min: 10, duracion_min: 40, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Ácido peeling, neutralizante, protector solar" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Hidratación facial intensiva", prep_min: 5, duracion_min: 45, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Ácido hialurónico tópico, velo colágeno" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Radiofrecuencia facial", prep_min: 10, duracion_min: 45, limpieza_min: 10, precio: 60, recurso_tipo: "Cabina + Equipo", insumos: "Gel conductor" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Microdermoabrasión / Dermaplaning", prep_min: 10, duracion_min: 45, limpieza_min: 10, precio: 50, recurso_tipo: "Cabina + Equipo", insumos: "Puntas estériles / hojilla estéril, sérum calmante" },
  // Masoterapia clínica
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje descontracturante / Puntos gatillo", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Aceite terapéutico" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Terapia miofascial / Neuromodulación manual", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Crema deslizamiento" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje deportivo / Pre y postoperatorio", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 50, recurso_tipo: "Cabina", insumos: "Aceite árnica" },
  // Drenaje y circulación
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Drenaje linfático manual (Vodder / Leduc)", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Talco / crema neutra" },
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Drenaje post-liposucción / abdominoplastia", prep_min: 10, duracion_min: 50, limpieza_min: 15, precio: 60, recurso_tipo: "Cabina", insumos: "Gasas estériles, gel ultrasonido" },
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Presoterapia secuencial", prep_min: 5, duracion_min: 40, limpieza_min: 10, precio: 35, recurso_tipo: "Cabina + Equipo", insumos: "Pantalón higiénico descartable" },
  // Herramientas y técnicas orientales
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Maderoterapia corporal", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Aceite reductor" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Piedras calientes / Ventosas / Reflexología", prep_min: 10, duracion_min: 60, limpieza_min: 15, precio: 55, recurso_tipo: "Cabina + Equipo", insumos: "Aceite esencial" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Shiatsu / Acupresión / Tailandés / Ayurvédico", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 60, recurso_tipo: "Cabina", insumos: "Aceite tibio / ropa cómoda" },
  // Aparatología
  { especialidad: "Spa / Centro de Estética", categoria: "Aparatología", nombre: "Cavitación / Criolipólisis", prep_min: 10, duracion_min: 50, limpieza_min: 15, precio: 80, recurso_tipo: "Cabina + Equipo", insumos: "Membrana anticongelante / gel" },
  { especialidad: "Spa / Centro de Estética", categoria: "Aparatología", nombre: "Láser / Depilación médica", prep_min: 10, duracion_min: 30, limpieza_min: 10, precio: 65, recurso_tipo: "Cabina + Equipo", insumos: "Rasuradora, gel frío, lentes protección" },
  // Recuperación y contraste
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Circuito Sauna + Cold Plunge / Baños de contraste", prep_min: 5, duracion_min: 45, limpieza_min: 15, precio: 40, recurso_tipo: "Zona húmeda", insumos: "Toallas, electrolitos" },
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Jacuzzi / Hidroterapia / Crioterapia / Luz roja / Aromaterapia", prep_min: 5, duracion_min: 40, limpieza_min: 15, precio: 45, recurso_tipo: "Zona húmeda", insumos: "Sales minerales, esencias" },
  // MedSpa (solo personal médico)
  { especialidad: "Spa / Centro de Estética", categoria: "MedSpa (Solo médico)", nombre: "Toxina botulínica / Rellenos / Hilos tensores", prep_min: 10, duracion_min: 40, limpieza_min: 10, precio: 220, recurso_tipo: "Cabina", insumos: "Jeringas, anestesia tópica, vial", requiere_medico: true },
  { especialidad: "Spa / Centro de Estética", categoria: "MedSpa (Solo médico)", nombre: "PRP / Mesoterapia médica", prep_min: 15, duracion_min: 45, limpieza_min: 10, precio: 130, recurso_tipo: "Cabina + Equipo", insumos: "Tubos citrato, microagujas, activos", requiere_medico: true },
  // Opcionales
  { especialidad: "Spa / Centro de Estética", categoria: "Opcionales", nombre: "Manicure / Pedicure / Pestañas / Cejas / Micropigmentación", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 35, recurso_tipo: "Cabina", insumos: "Kit descartable" },
  // Nutrición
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
  for (const nombre of ["Spa / Centro de Estética", "Nutrición"]) {
    await asegurarEspecialidadCentro(cId, nombre);
  }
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