// Única fuente de verdad: qué muestra la consulta según la especialidad.
// Aplica a todo centro y usuario, nuevo o existente. Una especialidad desconocida usa BASE.
const BASE = { documentos: ["recipe", "informe", "laboratorio", "reposo"], documentos: ["recipe", "informe", "laboratorio", "reposo"], signos: true, cie10: true, examen: true, examenes: "todo", procedimientos: ["Consulta / evaluación", "Control", "Procedimiento menor"] };
const p = (patron, cambios) => [patron, { ...BASE, ...cambios }];
const lista = (...x) => ["Consulta / evaluación", "Control", ...x];

const PERFILES = [
  p(/odontolog/, { signos: false, cie10: false, examen: false, examenes: "ninguno", documentos: ["reposo"], procedimientos: ["Evaluación / diagnóstico", "Limpieza (profilaxis)", "Resina / restauración", "Endodoncia", "Extracción", "Cirugía de cordales", "Ortodoncia (control)", "Blanqueamiento", "Corona / prótesis", "Implante", "Tratamiento periodontal", "Sellantes / flúor", "Radiografía"] }),
  p(/psicolog/, { signos: false, examen: false, examenes: "ninguno", procedimientos: lista("Terapia individual", "Terapia de pareja", "Terapia familiar", "Aplicación de pruebas") }),
  p(/psiquiatr/, { procedimientos: lista("Psicoterapia", "Ajuste de tratamiento") }),
  p(/nutrici/, { examen: false, procedimientos: lista("Antropometría", "Plan de alimentación") }),
  p(/fisioterap/, { examenes: "imagenes", procedimientos: lista("Terapia manual", "Electroterapia", "Ejercicio terapéutico") }),
  p(/podolog/, { signos: false, examenes: "imagenes", procedimientos: lista("Quiropodia", "Uña encarnada", "Curación") }),
  p(/pediatr|neonat/, { procedimientos: lista("Niño sano", "Vacunación", "Nebulización") }),
  p(/ginec|obstet/, { procedimientos: lista("Citología", "Ecografía", "Control prenatal", "Colocación de DIU") }),
  p(/cardiolog/, { procedimientos: lista("Electrocardiograma", "Ecocardiograma", "Holter", "MAPA") }),
  p(/dermatolog/, { procedimientos: lista("Biopsia de piel", "Crioterapia", "Electrocauterización") }),
  p(/traumatolog|ortoped/, { procedimientos: lista("Infiltración", "Inmovilización / yeso", "Curación") }),
  p(/oftalmolog/, { signos: false, examenes: "imagenes", procedimientos: lista("Refracción", "Fondo de ojo", "Tonometría") }),
  p(/otorrino/, { procedimientos: lista("Lavado de oído", "Nasofibroscopia") }),
];

export function perfilDe(especialidad) {
  const e = String(especialidad || "").toLowerCase();
  // Sin especialidad elegida no se muestra nada específico.
  if (!e) return { ...BASE, signos: false, examen: false, examenes: "ninguno", procedimientos: [] };
  return PERFILES.find(([patron]) => patron.test(e))?.[1] || BASE;
}
