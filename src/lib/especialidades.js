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

export const AREAS_SPA_CATALOGO = [
  "Faciales",
  "Masoterapia clínica",
  "Drenaje y circulación",
  "Técnicas orientales y herramientas",
  "Aparatología",
  "Recuperación y contraste",
  "Manicure y Pedicure",
  "Pestañas y Cejas",
  "Depilación",
  "Estética Médica Avanzada",
];

export const INSUMOS_SPA_INICIALES = [
  { nombre: "Guantes de nitrilo (caja x100)", tipo: "Descartable", area: "Cabina general", stock: 20, stock_minimo: 5, costo_unitario: 6.5, precio_venta: 0 },
  { nombre: "Rollos de sábana descartable para camilla", tipo: "Descartable", area: "Cabina general", stock: 12, stock_minimo: 3, costo_unitario: 8.0, precio_venta: 0 },
  { nombre: "Gorros y tapabocas descartables (paquete)", tipo: "Descartable", area: "Cabina general", stock: 15, stock_minimo: 4, costo_unitario: 4.5, precio_venta: 0 },
  { nombre: "Gasas estériles y algodón (paquete)", tipo: "Insumo de cabina", area: "Faciales", stock: 18, stock_minimo: 5, costo_unitario: 3.5, precio_venta: 0 },
  { nombre: "Gel limpiador facial y tónico calmante", tipo: "Producto facial/corporal", area: "Faciales", stock: 10, stock_minimo: 2, costo_unitario: 14.0, precio_venta: 28 },
  { nombre: "Mascarilla hidroplástica / Velo de colágeno", tipo: "Producto facial/corporal", area: "Faciales", stock: 25, stock_minimo: 6, costo_unitario: 2.5, precio_venta: 0 },
  { nombre: "Ácido para peeling + neutralizante", tipo: "Producto facial/corporal", area: "Faciales", stock: 6, stock_minimo: 2, costo_unitario: 22.0, precio_venta: 0 },
  { nombre: "Hojillas estériles dermaplaning / puntas", tipo: "Descartable", area: "Faciales", stock: 30, stock_minimo: 10, costo_unitario: 1.2, precio_venta: 0 },
  { nombre: "Aceite terapéutico neutro / árnica (1L)", tipo: "Aceite / Esencia", area: "Masoterapia clínica", stock: 8, stock_minimo: 2, costo_unitario: 12.0, precio_venta: 0 },
  { nombre: "Aceites esenciales aromaterapia", tipo: "Aceite / Esencia", area: "Recuperación y contraste", stock: 10, stock_minimo: 3, costo_unitario: 9.0, precio_venta: 18 },
  { nombre: "Crema de deslizamiento / drenaje linfático", tipo: "Producto facial/corporal", area: "Drenaje y circulación", stock: 8, stock_minimo: 2, costo_unitario: 15.0, precio_venta: 0 },
  { nombre: "Pantalones descartables presoterapia", tipo: "Descartable", area: "Drenaje y circulación", stock: 30, stock_minimo: 8, costo_unitario: 1.5, precio_venta: 0 },
  { nombre: "Gel conductor ultrasonido / RF (galón)", tipo: "Insumo de cabina", area: "Aparatología", stock: 6, stock_minimo: 2, costo_unitario: 11.0, precio_venta: 0 },
  { nombre: "Membranas anticongelantes criolipólisis", tipo: "Descartable", area: "Aparatología", stock: 20, stock_minimo: 5, costo_unitario: 3.5, precio_venta: 0 },
  { nombre: "Kit descartable manicure / pedicure (lima, palito)", tipo: "Descartable", area: "Manicure y Pedicure", stock: 50, stock_minimo: 12, costo_unitario: 0.9, precio_venta: 0 },
  { nombre: "Esmaltes semipermanentes / base / top coat", tipo: "Insumo de cabina", area: "Manicure y Pedicure", stock: 24, stock_minimo: 6, costo_unitario: 6.0, precio_venta: 0 },
  { nombre: "Adhesivo y blisters de pestañas / tinte cejas", tipo: "Insumo de cabina", area: "Pestañas y Cejas", stock: 12, stock_minimo: 3, costo_unitario: 14.0, precio_venta: 0 },
  { nombre: "Cera depilatoria + bandas descartables", tipo: "Insumo de cabina", area: "Depilación", stock: 14, stock_minimo: 4, costo_unitario: 10.0, precio_venta: 0 },
  { nombre: "Protector solar dermatológico (uso en casa)", tipo: "Producto uso en casa", area: "Faciales", stock: 12, stock_minimo: 3, costo_unitario: 16.0, precio_venta: 32 },
];

export const SERVICIOS_INICIALES_CATALOGO = [
  // Faciales
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Limpieza facial profunda", prep_min: 10, duracion_min: 50, limpieza_min: 10, precio: 40, recurso_tipo: "Cabina", insumos: "Gel limpiador, gasas, mascarilla calmante" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Peeling químico / enzimático", prep_min: 10, duracion_min: 40, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Ácido peeling, protector solar" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Hidratación facial intensiva", prep_min: 5, duracion_min: 45, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Mascarilla hidroplástica, gel limpiador" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Radiofrecuencia facial", prep_min: 10, duracion_min: 45, limpieza_min: 10, precio: 60, recurso_tipo: "Cabina + Equipo", insumos: "Gel conductor" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Microdermoabrasión", prep_min: 10, duracion_min: 45, limpieza_min: 10, precio: 50, recurso_tipo: "Cabina + Equipo", insumos: "Hojillas estériles, mascarilla" },
  { especialidad: "Spa / Centro de Estética", categoria: "Faciales", nombre: "Dermaplaning", prep_min: 10, duracion_min: 40, limpieza_min: 10, precio: 50, recurso_tipo: "Cabina", insumos: "Hojillas estériles dermaplaning, gasas" },
  // Masoterapia clínica
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje descontracturante", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Aceite terapéutico, rollo camilla" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje relajante / antiestrés", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 40, recurso_tipo: "Cabina", insumos: "Aceites esenciales, rollo camilla" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Terapia miofascial / Puntos gatillo", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Crema de deslizamiento" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje deportivo", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 50, recurso_tipo: "Cabina", insumos: "Aceite terapéutico" },
  { especialidad: "Spa / Centro de Estética", categoria: "Masoterapia clínica", nombre: "Masaje pre / postoperatorio", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Guantes de nitrilo, gasas estériles" },
  // Drenaje y circulación
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Drenaje linfático manual (Vodder / Leduc)", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Crema de deslizamiento" },
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Drenaje post-liposucción / abdominoplastia", prep_min: 10, duracion_min: 50, limpieza_min: 15, precio: 60, recurso_tipo: "Cabina", insumos: "Guantes de nitrilo, gasas estériles" },
  { especialidad: "Spa / Centro de Estética", categoria: "Drenaje y circulación", nombre: "Presoterapia secuencial", prep_min: 5, duracion_min: 40, limpieza_min: 10, precio: 35, recurso_tipo: "Cabina + Equipo", insumos: "Pantalones descartables presoterapia" },
  // Técnicas orientales y herramientas
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Maderoterapia corporal", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Aceite terapéutico" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Piedras calientes", prep_min: 10, duracion_min: 60, limpieza_min: 15, precio: 55, recurso_tipo: "Cabina + Equipo", insumos: "Aceites esenciales" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Ventosas (Cupping)", prep_min: 5, duracion_min: 45, limpieza_min: 10, precio: 45, recurso_tipo: "Cabina", insumos: "Aceite terapéutico, guantes de nitrilo" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Reflexología podal", prep_min: 5, duracion_min: 45, limpieza_min: 10, precio: 40, recurso_tipo: "Cabina", insumos: "Crema de deslizamiento" },
  { especialidad: "Spa / Centro de Estética", categoria: "Técnicas orientales y herramientas", nombre: "Shiatsu / Masaje Tailandés / Ayurvédico", prep_min: 5, duracion_min: 60, limpieza_min: 10, precio: 60, recurso_tipo: "Cabina", insumos: "Aceites esenciales" },
  // Aparatología
  { especialidad: "Spa / Centro de Estética", categoria: "Aparatología", nombre: "Cavitación ultrasónica", prep_min: 10, duracion_min: 45, limpieza_min: 15, precio: 65, recurso_tipo: "Cabina + Equipo", insumos: "Gel conductor ultrasonido" },
  { especialidad: "Spa / Centro de Estética", categoria: "Aparatología", nombre: "Criolipólisis", prep_min: 10, duracion_min: 50, limpieza_min: 15, precio: 90, recurso_tipo: "Cabina + Equipo", insumos: "Membranas anticongelantes" },
  { especialidad: "Spa / Centro de Estética", categoria: "Aparatología", nombre: "Electroestimulación / Gimnasia pasiva", prep_min: 5, duracion_min: 40, limpieza_min: 10, precio: 35, recurso_tipo: "Cabina + Equipo", insumos: "Gel conductor" },
  // Recuperación y contraste
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Sauna seco / vapor", prep_min: 5, duracion_min: 30, limpieza_min: 10, precio: 25, recurso_tipo: "Zona húmeda", insumos: "Aceites esenciales" },
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Cold Plunge / Baños de contraste", prep_min: 5, duracion_min: 30, limpieza_min: 10, precio: 30, recurso_tipo: "Zona húmeda", insumos: "Gorros descartables" },
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Jacuzzi / Hidroterapia", prep_min: 5, duracion_min: 40, limpieza_min: 15, precio: 40, recurso_tipo: "Zona húmeda", insumos: "Aceites esenciales" },
  { especialidad: "Spa / Centro de Estética", categoria: "Recuperación y contraste", nombre: "Terapia de luz roja / Aromaterapia", prep_min: 5, duracion_min: 30, limpieza_min: 10, precio: 30, recurso_tipo: "Cabina + Equipo", insumos: "Aceites esenciales" },
  // Manicure y Pedicure
  { especialidad: "Spa / Centro de Estética", categoria: "Manicure y Pedicure", nombre: "Manicure clásico", prep_min: 5, duracion_min: 40, limpieza_min: 5, precio: 15, recurso_tipo: "Cabina", insumos: "Kit descartable manicure" },
  { especialidad: "Spa / Centro de Estética", categoria: "Manicure y Pedicure", nombre: "Manicure semipermanente", prep_min: 5, duracion_min: 50, limpieza_min: 5, precio: 22, recurso_tipo: "Cabina", insumos: "Kit descartable manicure, esmaltes semipermanentes" },
  { especialidad: "Spa / Centro de Estética", categoria: "Manicure y Pedicure", nombre: "Pedicure Spa", prep_min: 5, duracion_min: 50, limpieza_min: 10, precio: 25, recurso_tipo: "Cabina", insumos: "Kit descartable manicure, guantes de nitrilo" },
  { especialidad: "Spa / Centro de Estética", categoria: "Manicure y Pedicure", nombre: "Uñas acrílicas / Gel", prep_min: 5, duracion_min: 90, limpieza_min: 10, precio: 40, recurso_tipo: "Cabina", insumos: "Kit descartable manicure, esmaltes semipermanentes" },
  // Pestañas y Cejas
  { especialidad: "Spa / Centro de Estética", categoria: "Pestañas y Cejas", nombre: "Diseño y depilación de cejas", prep_min: 5, duracion_min: 25, limpieza_min: 5, precio: 12, recurso_tipo: "Cabina", insumos: "Cera depilatoria, algodón" },
  { especialidad: "Spa / Centro de Estética", categoria: "Pestañas y Cejas", nombre: "Laminado de cejas", prep_min: 5, duracion_min: 45, limpieza_min: 5, precio: 30, recurso_tipo: "Cabina", insumos: "Adhesivo y blisters, algodón" },
  { especialidad: "Spa / Centro de Estética", categoria: "Pestañas y Cejas", nombre: "Lifting de pestañas", prep_min: 5, duracion_min: 50, limpieza_min: 5, precio: 35, recurso_tipo: "Cabina", insumos: "Adhesivo y blisters de pestañas" },
  { especialidad: "Spa / Centro de Estética", categoria: "Pestañas y Cejas", nombre: "Extensiones de pestañas", prep_min: 5, duracion_min: 90, limpieza_min: 10, precio: 55, recurso_tipo: "Cabina", insumos: "Adhesivo y blisters de pestañas" },
  { especialidad: "Spa / Centro de Estética", categoria: "Pestañas y Cejas", nombre: "Micropigmentación de cejas / labios", prep_min: 10, duracion_min: 90, limpieza_min: 15, precio: 140, recurso_tipo: "Cabina", insumos: "Guantes de nitrilo, hojillas estériles" },
  // Depilación
  { especialidad: "Spa / Centro de Estética", categoria: "Depilación", nombre: "Depilación con cera (facial / corporal)", prep_min: 5, duracion_min: 35, limpieza_min: 10, precio: 25, recurso_tipo: "Cabina", insumos: "Cera depilatoria, guantes de nitrilo" },
  { especialidad: "Spa / Centro de Estética", categoria: "Depilación", nombre: "Depilación láser por zona", prep_min: 10, duracion_min: 30, limpieza_min: 10, precio: 60, recurso_tipo: "Cabina + Equipo", insumos: "Gel conductor, guantes de nitrilo" },
  // Estética Médica Avanzada (procedimientos médicos)
  { especialidad: "Spa / Centro de Estética", categoria: "Estética Médica Avanzada", nombre: "Toxina botulínica", prep_min: 10, duracion_min: 30, limpieza_min: 10, precio: 220, recurso_tipo: "Cabina", insumos: "Guantes de nitrilo, gasas estériles", requiere_medico: true },
  { especialidad: "Spa / Centro de Estética", categoria: "Estética Médica Avanzada", nombre: "Rellenos dérmicos / Ácido hialurónico", prep_min: 10, duracion_min: 45, limpieza_min: 10, precio: 260, recurso_tipo: "Cabina", insumos: "Guantes de nitrilo, gasas estériles", requiere_medico: true },
  { especialidad: "Spa / Centro de Estética", categoria: "Estética Médica Avanzada", nombre: "Plasma Rico en Plaquetas (PRP) / Mesoterapia", prep_min: 15, duracion_min: 45, limpieza_min: 10, precio: 130, recurso_tipo: "Cabina + Equipo", insumos: "Guantes de nitrilo, gasas estériles", requiere_medico: true },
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