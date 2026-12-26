// Motor de Escalas Clínicas Digitales por Especialidad — Saluxen
// Soporta pre-llenado automático desde signos vitales y datos del paciente,
// cálculo de puntaje/porcentaje y clasificación clínica para seguimiento histórico.

function calcularEdad(fechaNac) {
  if (!fechaNac) return null;
  const hoy = new Date();
  const nac = new Date(fechaNac);
  if (Number.isNaN(nac.getTime())) return null;
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return edad >= 0 ? edad : null;
}

function parseSistolica(ta) {
  if (!ta) return null;
  const match = String(ta).match(/(\d{2,3})/);
  return match ? Number(match[1]) : null;
}

export const ESCALAS_CLINICAS = [
  // ================= CARDIOLOGÍA =================
  {
    id: "framingham_10y",
    nombre: "Framingham — Riesgo Cardiovascular a 10 años",
    subtitulo: "Riesgo de evento cardiovascular mayor",
    especialidades: ["Cardiología", "Medicina Interna", "Medicina General", "Endocrinología"],
    descripcion:
      "Calcula el riesgo de evento cardiovascular mayor a 10 años considerando edad, sexo, presión sistólica, colesterol total, HDL, tabaquismo y diabetes.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", min: 20, max: 100, prefillFrom: "edad" },
      {
        key: "sexo",
        label: "Sexo biológico",
        type: "select",
        prefillFrom: "sexo",
        options: [
          { label: "Masculino", value: "M" },
          { label: "Femenino", value: "F" },
        ],
      },
      { key: "pas", label: "Presión sistólica (mmHg)", type: "number", min: 70, max: 260, prefillFrom: "presion_sistolica" },
      { key: "colesterol", label: "Colesterol total (mg/dL)", type: "number", min: 100, max: 450, placeholder: "200" },
      { key: "hdl", label: "Colesterol HDL (mg/dL)", type: "number", min: 15, max: 120, placeholder: "45" },
      { key: "tratado_hta", label: "En tratamiento antihipertensivo", type: "boolean" },
      { key: "fumador", label: "Tabaquismo activo", type: "boolean" },
      { key: "diabetes", label: "Diabetes mellitus", type: "boolean" },
    ],
    calcular(v) {
      const edad = Number(v.edad || 45);
      const pas = Number(v.pas || 120);
      const col = Number(v.colesterol || 190);
      const hdl = Number(v.hdl || 45);
      const esM = v.sexo !== "F";
      let pts = 0;

      // Puntuación simplificada calibrada Framingham ATP-III
      if (edad >= 70) pts += esM ? 11 : 12;
      else if (edad >= 60) pts += esM ? 8 : 9;
      else if (edad >= 50) pts += esM ? 6 : 6;
      else if (edad >= 40) pts += esM ? 3 : 2;

      if (col >= 280) pts += esM ? 4 : 5;
      else if (col >= 240) pts += esM ? 3 : 4;
      else if (col >= 200) pts += esM ? 2 : 2;

      if (hdl < 35) pts += 2;
      else if (hdl < 45) pts += 1;
      else if (hdl >= 60) pts -= 1;

      if (pas >= 160) pts += v.tratado_hta ? 4 : 3;
      else if (pas >= 140) pts += v.tratado_hta ? 3 : 2;
      else if (pas >= 130) pts += v.tratado_hta ? 2 : 1;

      if (v.fumador) pts += esM ? 3 : 3;
      if (v.diabetes) pts += esM ? 3 : 4;

      const pct = Math.min(45, Math.max(1, Math.round(Math.exp((pts - 9) * 0.22) * 4.5)));
      const riesgo = pct >= 20 ? "alto" : pct >= 10 ? "moderado" : "bajo";
      const categoria = pct >= 20 ? "Riesgo Alto (≥20%)" : pct >= 10 ? "Riesgo Moderado (10-19%)" : "Riesgo Bajo (<10%)";
      return {
        puntaje: `${pct}%`,
        riesgo,
        categoria,
        interpretacion: `Riesgo estimado de evento cardiovascular mayor a 10 años: ${pct}% (${pts} pts Framingham).`,
        conducta:
          riesgo === "alto"
            ? "Considerar estatina de alta intensidad, control estricto de PA y cambios de estilo de vida."
            : riesgo === "moderado"
              ? "Evaluar inicio de estatina según perfil lipídico y control metabólico."
              : "Mantener hábitos cardiosaludables y reevaluación periódica.",
      };
    },
  },
  {
    id: "cha2ds2_vasc",
    nombre: "CHA₂DS₂-VASc — Riesgo de ACV en FA",
    subtitulo: "Fibrilación Auricular no valvular",
    especialidades: ["Cardiología", "Medicina Interna", "Neurología"],
    descripcion: "Evalúa el riesgo anual de ACV en fibrilación auricular no valvular (0-9 puntos) y guía la anticoagulación.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", min: 18, max: 110, prefillFrom: "edad" },
      {
        key: "sexo",
        label: "Sexo",
        type: "select",
        prefillFrom: "sexo",
        options: [
          { label: "Masculino", value: "M" },
          { label: "Femenino", value: "F" },
        ],
      },
      { key: "icc", label: "C: Insuficiencia cardíaca congestiva / FEVI ≤40%", type: "boolean" },
      { key: "hta", label: "H: Hipertensión arterial", type: "boolean" },
      { key: "diabetes", label: "D: Diabetes mellitus", type: "boolean" },
      { key: "acv", label: "S₂: ACV / AIT / Embolia previa (+2 pts)", type: "boolean" },
      { key: "vascular", label: "V: Enfermedad vascular (IAM, EAP, placa aórtica)", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      const edad = Number(v.edad || 0);
      if (v.icc) pts += 1;
      if (v.hta) pts += 1;
      if (edad >= 75) pts += 2;
      else if (edad >= 65) pts += 1;
      if (v.diabetes) pts += 1;
      if (v.acv) pts += 2;
      if (v.vascular) pts += 1;
      if (v.sexo === "F") pts += 1;

      const sinSexo = v.sexo === "F" ? pts - 1 : pts;
      let riesgo = "bajo";
      let categoria = "Riesgo Bajo";
      let conducta = "No requiere anticoagulación oral.";
      if (sinSexo >= 2) {
        riesgo = "alto";
        categoria = "Indicación firme de anticoagulación";
        conducta = "Anticoagulación oral recomendada (ACOD preferido sobre warfarina si no hay contraindicación).";
      } else if (sinSexo === 1) {
        riesgo = "moderado";
        categoria = "Considerar anticoagulación";
        conducta = "Valorar anticoagulación oral individualizando riesgo de sangrado (HAS-BLED).";
      }
      return {
        puntaje: `${pts} / 9`,
        riesgo,
        categoria,
        interpretacion: `Puntaje CHA₂DS₂-VASc = ${pts}. ${categoria}.`,
        conducta,
      };
    },
  },
  {
    id: "has_bled",
    nombre: "HAS-BLED — Riesgo de Sangrado Mayor",
    subtitulo: "Complemento de CHA₂DS₂-VASc en anticoagulación",
    especialidades: ["Cardiología", "Medicina Interna"],
    descripcion: "Evalúa el riesgo de sangrado mayor en pacientes anticoagulados e identifica factores modificables.",
    campos: [
      { key: "pas", label: "Presión sistólica (mmHg)", type: "number", prefillFrom: "presion_sistolica" },
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
      { key: "renal", label: "Disfunción renal (Cr >2.26 mg/dL o diálisis)", type: "boolean" },
      { key: "hepatica", label: "Disfunción hepática (cirrosis o bilirrubina/transaminasas elevadas)", type: "boolean" },
      { key: "acv", label: "ACV previo", type: "boolean" },
      { key: "sangrado", label: "Historia o predisposición a sangrado", type: "boolean" },
      { key: "inr", label: "INR lábil (TTR <60%)", type: "boolean" },
      { key: "farmacos", label: "Uso concomitante de antiagregantes / AINEs", type: "boolean" },
      { key: "alcohol", label: "Consumo excesivo de alcohol (≥8 copas/semana)", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      if (Number(v.pas || 0) > 160) pts += 1;
      if (v.renal) pts += 1;
      if (v.hepatica) pts += 1;
      if (v.acv) pts += 1;
      if (v.sangrado) pts += 1;
      if (v.inr) pts += 1;
      if (Number(v.edad || 0) > 65) pts += 1;
      if (v.farmacos) pts += 1;
      if (v.alcohol) pts += 1;
      const riesgo = pts >= 3 ? "alto" : pts >= 2 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 9`,
        riesgo,
        categoria: pts >= 3 ? "Alto riesgo de sangrado (≥3)" : "Riesgo bajo/moderado (<3)",
        interpretacion: `Puntaje HAS-BLED = ${pts}. No contraindica la anticoagulación, pero exige corregir factores modificables.`,
        conducta: pts >= 3 ? "Corregir PA >160, suspender AINEs innecesarios y seguimiento estrecho." : "Seguimiento habitual.",
      };
    },
  },
  {
    id: "grace",
    nombre: "GRACE — Síndrome Coronario Agudo",
    subtitulo: "Mortalidad intrahospitalaria en SCA",
    especialidades: ["Cardiología", "Medicina Interna"],
    descripcion: "Calcula el riesgo de mortalidad intrahospitalaria en SCA. FC y PAS se pre-llenan desde signos vitales.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
      { key: "fc", label: "Frecuencia cardíaca (lpm)", type: "number", prefillFrom: "frecuencia_cardiaca" },
      { key: "pas", label: "Presión sistólica (mmHg)", type: "number", prefillFrom: "presion_sistolica" },
      { key: "creatinina", label: "Creatinina sérica (mg/dL)", type: "number", step: "0.1", placeholder: "1.0" },
      {
        key: "killip",
        label: "Clase Killip",
        type: "select",
        options: [
          { label: "I - Sin insuficiencia cardíaca", value: "1" },
          { label: "II - Estertores / IY / S3", value: "2" },
          { label: "III - Edema agudo de pulmón", value: "3" },
          { label: "IV - Shock cardiogénico", value: "4" },
        ],
      },
      { key: "paro", label: "Paro cardíaco al ingreso", type: "boolean" },
      { key: "st", label: "Desviación del segmento ST", type: "boolean" },
      { key: "enzimas", label: "Troponinas / enzimas cardíacas elevadas", type: "boolean" },
    ],
    calcular(v) {
      const edad = Number(v.edad || 50);
      const fc = Number(v.fc || 75);
      const pas = Number(v.pas || 120);
      const cr = Number(v.creatinina || 1.0);
      const killip = Number(v.killip || 1);
      let pts = 0;
      pts += Math.max(0, Math.round((edad - 20) * 1.4));
      pts += Math.max(0, Math.round((fc - 50) * 0.45));
      pts += Math.max(0, Math.round((200 - Math.min(200, pas)) * 0.42));
      pts += Math.round(cr * 10);
      pts += (killip - 1) * 20;
      if (v.paro) pts += 39;
      if (v.st) pts += 28;
      if (v.enzimas) pts += 14;

      const riesgo = pts > 140 ? "alto" : pts > 108 ? "moderado" : "bajo";
      const mort = pts > 140 ? ">3%" : pts > 108 ? "1–3%" : "<1%";
      return {
        puntaje: `${pts} pts (Mort. ${mort})`,
        riesgo,
        categoria: riesgo === "alto" ? "Riesgo Alto (>140)" : riesgo === "moderado" ? "Riesgo Intermedio (109-140)" : "Riesgo Bajo (≤108)",
        interpretacion: `Score GRACE = ${pts} puntos. Mortalidad intrahospitalaria estimada: ${mort}.`,
        conducta: riesgo === "alto" ? "Estrategia invasiva temprana (<24h) en unidad coronaria." : "Estratificación y manejo según protocolo SCA.",
      };
    },
  },
  {
    id: "wells_tep",
    nombre: "Wells — Tromboembolismo Pulmonar (TEP)",
    subtitulo: "Probabilidad clínica pretest de TEP",
    especialidades: ["Cardiología", "Neumología", "Medicina Interna"],
    descripcion: "Guía la decisión entre solicitar Dímero D o AngioTAC pulmonar.",
    campos: [
      { key: "fc", label: "Frecuencia cardíaca (lpm)", type: "number", prefillFrom: "frecuencia_cardiaca" },
      { key: "tvp", label: "Signos clínicos de TVP (+3 pts)", type: "boolean" },
      { key: "alt", label: "Diagnóstico alternativo menos probable que TEP (+3 pts)", type: "boolean" },
      { key: "inmov", label: "Inmovilización ≥3 días o cirugía <4 semanas (+1.5 pts)", type: "boolean" },
      { key: "previo", label: "TEP o TVP previa (+1.5 pts)", type: "boolean" },
      { key: "hemoptisis", label: "Hemoptisis (+1 pt)", type: "boolean" },
      { key: "cancer", label: "Cáncer activo o en últimos 6 meses (+1 pt)", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      if (Number(v.fc || 0) > 100) pts += 1.5;
      if (v.tvp) pts += 3;
      if (v.alt) pts += 3;
      if (v.inmov) pts += 1.5;
      if (v.previo) pts += 1.5;
      if (v.hemoptisis) pts += 1;
      if (v.cancer) pts += 1;
      const riesgo = pts > 6 ? "alto" : pts >= 2 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} pts`,
        riesgo,
        categoria: pts > 4 ? "TEP Probable (>4)" : "TEP Improbable (≤4)",
        interpretacion: `Score de Wells TEP = ${pts}.`,
        conducta: pts > 4 ? "Solicitar AngioTAC de tórax directamente." : "Solicitar Dímero D de alta sensibilidad; si negativo, descarta TEP.",
      };
    },
  },
  {
    id: "killip",
    nombre: "Killip-Kimball — Falla Cardíaca en IAM",
    subtitulo: "Clasificación clínica en infarto agudo",
    especialidades: ["Cardiología"],
    descripcion: "Clasifica la severidad de la insuficiencia cardíaca aguda en el infarto de miocardio.",
    campos: [
      {
        key: "clase",
        label: "Hallazgos clínicos al examen físico",
        type: "select",
        options: [
          { label: "Clase I: Sin signos de insuficiencia cardíaca", value: "1" },
          { label: "Clase II: Estertores en <50% campos pulmonares, S3 o IY", value: "2" },
          { label: "Clase III: Edema agudo de pulmón (estertores >50%)", value: "3" },
          { label: "Clase IV: Shock cardiogénico (PAS <90, hipoperfusión)", value: "4" },
        ],
      },
    ],
    calcular(v) {
      const c = Number(v.clase || 1);
      const map = {
        1: { riesgo: "bajo", cat: "Killip I (Mortalidad ~6%)", cond: "Monitorización en unidad coronaria." },
        2: { riesgo: "moderado", cat: "Killip II (Mortalidad ~17%)", cond: "Diuréticos IV, vasodilatadores si PAS lo permite." },
        3: { riesgo: "alto", cat: "Killip III (Mortalidad ~38%)", cond: "Oxigenoterapia/VMNI, diuréticos IV y soporte." },
        4: { riesgo: "critico", cat: "Killip IV (Mortalidad ~81%)", cond: "Soporte vasopresor/inotrópico y revascularización urgente." },
      };
      const r = map[c] || map[1];
      return { puntaje: `Clase ${c}`, riesgo: r.riesgo, categoria: r.cat, interpretacion: r.cat, conducta: r.cond };
    },
  },
  {
    id: "wells_tvp",
    nombre: "Wells TVP — Trombosis Venosa Profunda",
    subtitulo: "Probabilidad clínica de TVP en miembros inferiores",
    especialidades: ["Cardiología", "Medicina Interna", "Cirugía General"],
    descripcion: "Estima la probabilidad pretest de TVP para decidir Eco-Doppler venoso o Dímero D.",
    campos: [
      { key: "cancer", label: "Cáncer activo (+1)", type: "boolean" },
      { key: "paralisis", label: "Parálisis, paresia o inmovilización reciente de MMII (+1)", type: "boolean" },
      { key: "encamado", label: "Encamado >3 días o cirugía mayor <12 semanas (+1)", type: "boolean" },
      { key: "dolor", label: "Dolor localizado a lo largo del sistema venoso profundo (+1)", type: "boolean" },
      { key: "edema_todo", label: "Edema de toda la extremidad (+1)", type: "boolean" },
      { key: "pantorrilla", label: "Pantorrilla >3 cm respecto a la contralateral (+1)", type: "boolean" },
      { key: "fovea", label: "Edema con fóvea en pierna sintomática (+1)", type: "boolean" },
      { key: "colaterales", label: "Venas colaterales superficiales no varicosas (+1)", type: "boolean" },
      { key: "alternativo", label: "Diagnóstico alternativo igual o más probable (-2)", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      ["cancer", "paralisis", "encamado", "dolor", "edema_todo", "pantorrilla", "fovea", "colaterales"].forEach((k) => {
        if (v[k]) pts += 1;
      });
      if (v.alternativo) pts -= 2;
      const riesgo = pts >= 3 ? "alto" : pts >= 1 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} pts`,
        riesgo,
        categoria: pts >= 2 ? "TVP Probable (≥2)" : "TVP Improbable (<2)",
        interpretacion: `Score Wells TVP = ${pts} puntos.`,
        conducta: pts >= 2 ? "Realizar Eco-Doppler venoso de miembro inferior." : "Solicitar Dímero D; si negativo, descarta TVP.",
      };
    },
  },

  // ================= PEDIATRÍA =================
  {
    id: "apgar",
    nombre: "Test de Apgar",
    subtitulo: "Vitalidad del recién nacido (1 y 5 min)",
    especialidades: ["Pediatría", "Ginecología y Obstetricia"],
    descripcion: "Evalúa frecuencia cardíaca, esfuerzo respiratorio, tono muscular, irritabilidad refleja y coloración.",
    campos: [
      {
        key: "fc",
        label: "Frecuencia cardíaca",
        type: "select",
        options: [
          { label: "0 - Ausente", value: "0" },
          { label: "1 - <100 lpm", value: "1" },
          { label: "2 - ≥100 lpm", value: "2" },
        ],
      },
      {
        key: "resp",
        label: "Esfuerzo respiratorio",
        type: "select",
        options: [
          { label: "0 - Ausente", value: "0" },
          { label: "1 - Llanto débil / irregular", value: "1" },
          { label: "2 - Llanto vigoroso", value: "2" },
        ],
      },
      {
        key: "tono",
        label: "Tono muscular",
        type: "select",
        options: [
          { label: "0 - Flácido", value: "0" },
          { label: "1 - Flexión moderada", value: "1" },
          { label: "2 - Movimientos activos", value: "2" },
        ],
      },
      {
        key: "reflejo",
        label: "Irritabilidad refleja",
        type: "select",
        options: [
          { label: "0 - Sin respuesta", value: "0" },
          { label: "1 - Muecas", value: "1" },
          { label: "2 - Llanto / tos / estornudo", value: "2" },
        ],
      },
      {
        key: "color",
        label: "Coloración",
        type: "select",
        options: [
          { label: "0 - Cianosis generalizada / palidez", value: "0" },
          { label: "1 - Acrocianosis", value: "1" },
          { label: "2 - Rosado completo", value: "2" },
        ],
      },
    ],
    calcular(v) {
      const pts = Number(v.fc || 0) + Number(v.resp || 0) + Number(v.tono || 0) + Number(v.reflejo || 0) + Number(v.color || 0);
      const riesgo = pts <= 3 ? "critico" : pts <= 6 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 10`,
        riesgo,
        categoria: pts >= 7 ? "Normal (7-10)" : pts >= 4 ? "Depresión moderada (4-6)" : "Depresión severa (0-3)",
        interpretacion: `Apgar = ${pts}/10.`,
        conducta: pts < 7 ? "Iniciar medidas de reanimación neonatal y reevaluar a los 5 min." : "Cuidados de rutina del recién nacido.",
      };
    },
  },
  {
    id: "silverman",
    nombre: "Silverman-Anderson — Dificultad Respiratoria",
    subtitulo: "Distrés respiratorio neonatal / pediátrico",
    especialidades: ["Pediatría", "Neumología"],
    descripcion: "Evalúa disociación toracoabdominal, tiraje, aleteo nasal, retracción xifoidea y quejido.",
    campos: [
      { key: "disoc", label: "Disociación toracoabdominal (0-2)", type: "number", min: 0, max: 2 },
      { key: "tiraje", label: "Tiraje intercostal (0-2)", type: "number", min: 0, max: 2 },
      { key: "xif", label: "Retracción xifoidea (0-2)", type: "number", min: 0, max: 2 },
      { key: "aleteo", label: "Aleteo nasal (0-2)", type: "number", min: 0, max: 2 },
      { key: "quejido", label: "Quejido espiratorio (0-2)", type: "number", min: 0, max: 2 },
    ],
    calcular(v) {
      const pts = Number(v.disoc || 0) + Number(v.tiraje || 0) + Number(v.xif || 0) + Number(v.aleteo || 0) + Number(v.quejido || 0);
      const riesgo = pts >= 7 ? "critico" : pts >= 4 ? "alto" : pts >= 1 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 10`,
        riesgo,
        categoria: pts === 0 ? "Sin dificultad respiratoria" : pts <= 3 ? "Leve (1-3)" : pts <= 6 ? "Moderada (4-6)" : "Severa (7-10)",
        interpretacion: `Silverman-Anderson = ${pts}/10.`,
        conducta: pts >= 4 ? "Oxigenoterapia / CPAP y valoración urgente." : "Vigilancia clínica y oximetría.",
      };
    },
  },
  {
    id: "deshidratacion_oms",
    nombre: "Deshidratación Pediátrica (OMS / Gorelick)",
    subtitulo: "Grado de deshidratación en diarrea/vómitos",
    especialidades: ["Pediatría"],
    descripcion: "Clasifica el déficit hídrico para definir plan de hidratación A, B o C.",
    campos: [
      { key: "ojos", label: "Ojos hundidos", type: "boolean" },
      { key: "lagrimas", label: "Ausencia de lágrimas", type: "boolean" },
      { key: "mucosas", label: "Mucosas secas", type: "boolean" },
      { key: "pliegue", label: "Signo del pliegue lento (≥2 seg)", type: "boolean" },
      { key: "estado", label: "Letargia o irritabilidad marcada", type: "boolean" },
      { key: "llene", label: "Llene capilar >2 seg", type: "boolean" },
    ],
    calcular(v) {
      const pts = ["ojos", "lagrimas", "mucosas", "pliegue", "estado", "llene"].filter((k) => v[k]).length;
      const riesgo = pts >= 4 ? "critico" : pts >= 2 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 6 signos`,
        riesgo,
        categoria: pts >= 4 ? "Deshidratación Grave (Plan C)" : pts >= 2 ? "Deshidratación Moderada (Plan B)" : "Sin deshidratación / Leve (Plan A)",
        interpretacion: `${pts} signos clínicos presentes.`,
        conducta: pts >= 4 ? "Hidratación parenteral de emergencia (Plan C)." : pts >= 2 ? "Sales de rehidratación oral 50-100 ml/kg en 4h (Plan B)." : "Plan A ambulatorio con SRO tras cada evacuación.",
      };
    },
  },

  // ================= NEUROLOGÍA Y PSIQUIATRÍA / PSICOLOGÍA =================
  {
    id: "glasgow",
    nombre: "Escala de Coma de Glasgow",
    subtitulo: "Nivel de conciencia (3 a 15 puntos)",
    especialidades: ["Neurología", "Medicina Interna", "Medicina General", "Cirugía General", "Pediatría"],
    descripcion: "Evalúa apertura ocular, respuesta verbal y respuesta motora.",
    campos: [
      {
        key: "ocular",
        label: "Apertura ocular",
        type: "select",
        options: [
          { label: "4 - Espontánea", value: "4" },
          { label: "3 - A la orden verbal", value: "3" },
          { label: "2 - Al dolor", value: "2" },
          { label: "1 - Ninguna", value: "1" },
        ],
      },
      {
        key: "verbal",
        label: "Respuesta verbal",
        type: "select",
        options: [
          { label: "5 - Orientada", value: "5" },
          { label: "4 - Confusa", value: "4" },
          { label: "3 - Palabras inapropiadas", value: "3" },
          { label: "2 - Sonidos incomprensibles", value: "2" },
          { label: "1 - Ninguna", value: "1" },
        ],
      },
      {
        key: "motora",
        label: "Respuesta motora",
        type: "select",
        options: [
          { label: "6 - Obedece órdenes", value: "6" },
          { label: "5 - Localiza el dolor", value: "5" },
          { label: "4 - Retira al dolor", value: "4" },
          { label: "3 - Flexión anormal (decorticación)", value: "3" },
          { label: "2 - Extensión (descerebración)", value: "2" },
          { label: "1 - Ninguna", value: "1" },
        ],
      },
    ],
    calcular(v) {
      const pts = Number(v.ocular || 4) + Number(v.verbal || 5) + Number(v.motora || 6);
      const riesgo = pts <= 8 ? "critico" : pts <= 12 ? "alto" : pts <= 14 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 15`,
        riesgo,
        categoria: pts <= 8 ? "TCE/Coma Grave (≤8)" : pts <= 12 ? "Moderado (9-12)" : pts <= 14 ? "Leve (13-14)" : "Normal (15)",
        interpretacion: `Glasgow = ${pts}/15 (O${v.ocular || 4} V${v.verbal || 5} M${v.motora || 6}).`,
        conducta: pts <= 8 ? "Protección de vía aérea (intubación) y TAC craneal urgente." : "Vigilancia neurológica seriada.",
      };
    },
  },
  {
    id: "phq9",
    nombre: "PHQ-9 — Cribado y Severidad de Depresión",
    subtitulo: "Cuestionario de salud del paciente (0-27)",
    especialidades: ["Psicología", "Psiquiatría", "Medicina General", "Medicina Interna"],
    descripcion: "Mide frecuencia de síntomas depresivos en las últimas 2 semanas (0=Nunca, 1=Varios días, 2=Más de la mitad, 3=Casi todos los días).",
    campos: [
      { key: "p1", label: "Poco interés o placer en hacer cosas (0-3)", type: "number", min: 0, max: 3 },
      { key: "p2", label: "Sentirse decaído, deprimido o sin esperanza (0-3)", type: "number", min: 0, max: 3 },
      { key: "p3", label: "Problemas de sueño (insomnio o hipersomnia) (0-3)", type: "number", min: 0, max: 3 },
      { key: "p4", label: "Cansancio o poca energía (0-3)", type: "number", min: 0, max: 3 },
      { key: "p5", label: "Poco apetito o comer en exceso (0-3)", type: "number", min: 0, max: 3 },
      { key: "p6", label: "Sentirse mal consigo mismo o fracaso (0-3)", type: "number", min: 0, max: 3 },
      { key: "p7", label: "Dificultad para concentrarse (0-3)", type: "number", min: 0, max: 3 },
      { key: "p8", label: "Lentitud o agitación psicomotora (0-3)", type: "number", min: 0, max: 3 },
      { key: "p9", label: "Pensamientos de autolesión o muerte (0-3)", type: "number", min: 0, max: 3 },
    ],
    calcular(v) {
      const pts = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((s, i) => s + Number(v[`p${i}`] || 0), 0);
      const riesgo = Number(v.p9 || 0) > 0 || pts >= 20 ? "critico" : pts >= 15 ? "alto" : pts >= 10 ? "moderado" : "bajo";
      const cat =
        pts >= 20 ? "Depresión Severa (20-27)" : pts >= 15 ? "Moderadamente Severa (15-19)" : pts >= 10 ? "Moderada (10-14)" : pts >= 5 ? "Leve (5-9)" : "Mínima (0-4)";
      return {
        puntaje: `${pts} / 27`,
        riesgo,
        categoria: cat,
        interpretacion: `PHQ-9 = ${pts}/27.${Number(v.p9 || 0) > 0 ? " ⚠️ ALERTA: Ítem 9 positivo (ideación)." : ""}`,
        conducta: pts >= 10 ? "Indicar psicoterapia y evaluar farmacoterapia antidepresiva." : "Seguimiento y psicoeducación.",
      };
    },
  },
  {
    id: "gad7",
    nombre: "GAD-7 — Trastorno de Ansiedad Generalizada",
    subtitulo: "Severidad de ansiedad (0-21)",
    especialidades: ["Psicología", "Psiquiatría", "Medicina General"],
    descripcion: "Evalúa síntomas de ansiedad en las últimas 2 semanas (0=Nunca a 3=Casi todos los días).",
    campos: [
      { key: "g1", label: "Nerviosismo, ansiedad o tensión (0-3)", type: "number", min: 0, max: 3 },
      { key: "g2", label: "Incapacidad para detener la preocupación (0-3)", type: "number", min: 0, max: 3 },
      { key: "g3", label: "Preocupación excesiva por distintas cosas (0-3)", type: "number", min: 0, max: 3 },
      { key: "g4", label: "Dificultad para relajarse (0-3)", type: "number", min: 0, max: 3 },
      { key: "g5", label: "Inquietud difícil de mantener calma (0-3)", type: "number", min: 0, max: 3 },
      { key: "g6", label: "Irritabilidad o facilidad para molestarse (0-3)", type: "number", min: 0, max: 3 },
      { key: "g7", label: "Miedo de que algo terrible pueda pasar (0-3)", type: "number", min: 0, max: 3 },
    ],
    calcular(v) {
      const pts = [1, 2, 3, 4, 5, 6, 7].reduce((s, i) => s + Number(v[`g${i}`] || 0), 0);
      const riesgo = pts >= 15 ? "alto" : pts >= 10 ? "moderado" : "bajo";
      const cat = pts >= 15 ? "Ansiedad Severa (15-21)" : pts >= 10 ? "Moderada (10-14)" : pts >= 5 ? "Leve (5-9)" : "Mínima (0-4)";
      return { puntaje: `${pts} / 21`, riesgo, categoria: cat, interpretacion: `GAD-7 = ${pts}/21.`, conducta: pts >= 10 ? "Terapia cognitivo-conductual / evaluación psiquiátrica." : "Técnicas de manejo del estrés." };
    },
  },

  // ================= MEDICINA INTERNA / NEUMOLOGÍA / INFECTOLOGÍA =================
  {
    id: "curb65",
    nombre: "CURB-65 — Severidad de Neumonía",
    subtitulo: "Decisión de manejo ambulatorio vs hospitalario",
    especialidades: ["Neumología", "Medicina Interna", "Infectología", "Medicina General"],
    descripcion: "Evalúa confusión, urea, frecuencia respiratoria, presión arterial y edad ≥65 años.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
      { key: "pas", label: "Presión sistólica (mmHg)", type: "number", prefillFrom: "presion_sistolica" },
      { key: "confusion", label: "Confusión aguda de nueva aparición", type: "boolean" },
      { key: "urea", label: "Urea >42 mg/dL (BUN >19 mg/dL)", type: "boolean" },
      { key: "fr", label: "Frecuencia respiratoria ≥30 rpm", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      if (v.confusion) pts += 1;
      if (v.urea) pts += 1;
      if (v.fr) pts += 1;
      if (Number(v.pas || 120) < 90) pts += 1;
      if (Number(v.edad || 0) >= 65) pts += 1;
      const riesgo = pts >= 3 ? "alto" : pts === 2 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 5`,
        riesgo,
        categoria: pts >= 3 ? "Neumonía Grave (≥3)" : pts === 2 ? "Moderada (2)" : "Leve (0-1)",
        interpretacion: `CURB-65 = ${pts}/5.`,
        conducta: pts >= 3 ? "Hospitalización / valorar UCI." : pts === 2 ? "Considerar ingreso hospitalario corto o vigilancia estrecha." : "Tratamiento antibiótico ambulatorio.",
      };
    },
  },
  {
    id: "qsofa",
    nombre: "qSOFA — Cribado Rápido de Sepsis",
    subtitulo: "Identificación temprana de riesgo de sepsis",
    especialidades: ["Medicina Interna", "Infectología", "Medicina General", "Cirugía General"],
    descripcion: "Evalúa alteración mental, PAS ≤100 mmHg y taquipnea ≥22 rpm.",
    campos: [
      { key: "pas", label: "Presión sistólica (mmHg)", type: "number", prefillFrom: "presion_sistolica" },
      { key: "mental", label: "Alteración del estado mental (Glasgow <15)", type: "boolean" },
      { key: "fr", label: "Frecuencia respiratoria ≥22 rpm", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      if (Number(v.pas || 120) <= 100) pts += 1;
      if (v.mental) pts += 1;
      if (v.fr) pts += 1;
      const riesgo = pts >= 2 ? "critico" : pts === 1 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 3`,
        riesgo,
        categoria: pts >= 2 ? "Alto riesgo de sepsis (≥2)" : "Bajo riesgo (<2)",
        interpretacion: `qSOFA = ${pts}/3.`,
        conducta: pts >= 2 ? "Activar código sepsis: hemocultivos, lactato, fluidos y antibiótico empírico en <1h." : "Monitorizar evolución clínica.",
      };
    },
  },

  // ================= GINECOLOGÍA Y OBSTETRICIA =================
  {
    id: "bishop",
    nombre: "Índice de Bishop — Maduración Cervical",
    subtitulo: "Probabilidad de éxito en inducción del parto",
    especialidades: ["Ginecología y Obstetricia"],
    descripcion: "Evalúa dilatación, borramiento, estación fetal, consistencia y posición cervical.",
    campos: [
      { key: "dilatacion", label: "Dilatación (0-3 pts)", type: "number", min: 0, max: 3 },
      { key: "borramiento", label: "Borramiento (0-3 pts)", type: "number", min: 0, max: 3 },
      { key: "estacion", label: "Estación / Plano de Hodge (0-3 pts)", type: "number", min: 0, max: 3 },
      { key: "consistencia", label: "Consistencia (0=Firme, 1=Media, 2=Blanda)", type: "number", min: 0, max: 2 },
      { key: "posicion", label: "Posición (0=Posterior, 1=Media, 2=Anterior)", type: "number", min: 0, max: 2 },
    ],
    calcular(v) {
      const pts = Number(v.dilatacion || 0) + Number(v.borramiento || 0) + Number(v.estacion || 0) + Number(v.consistencia || 0) + Number(v.posicion || 0);
      const riesgo = pts < 6 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 13`,
        riesgo,
        categoria: pts >= 8 ? "Cérvix Favorable (≥8)" : pts >= 6 ? "Intermedio (6-7)" : "Cérvix Desfavorable (<6)",
        interpretacion: `Bishop = ${pts}/13.`,
        conducta: pts < 6 ? "Maduración cervical previa con prostaglandinas/balón antes de oxitocina." : "Apta para inducción directa con oxitocina.",
      };
    },
  },

  // ================= TRAUMATOLOGÍA / FISIOTERAPIA / REUMATOLOGÍA =================
  {
    id: "eva_dolor",
    nombre: "EVA — Escala Visual Analógica del Dolor",
    subtitulo: "Intensidad del dolor (0 a 10)",
    especialidades: ["Traumatología", "Fisioterapia", "Reumatología", "Medicina General", "Odontología", "Oncología"],
    descripcion: "Cuantifica la intensidad subjetiva del dolor para seguimiento analgésico.",
    campos: [
      { key: "dolor", label: "Intensidad del dolor (0 = Sin dolor, 10 = Máximo imaginable)", type: "number", min: 0, max: 10 },
      { key: "cronico", label: "Dolor de duración >3 meses", type: "boolean" },
    ],
    calcular(v) {
      const pts = Number(v.dolor || 0);
      const riesgo = pts >= 7 ? "alto" : pts >= 4 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 10`,
        riesgo,
        categoria: pts >= 7 ? "Dolor Severo (7-10)" : pts >= 4 ? "Dolor Moderado (4-6)" : pts >= 1 ? "Dolor Leve (1-3)" : "Sin dolor (0)",
        interpretacion: `EVA = ${pts}/10 (${v.cronico ? "crónico" : "agudo"}).`,
        conducta: pts >= 7 ? "Escalón III OMS / analgesia potente y estudio etiológico." : pts >= 4 ? "Escalón II (AINE + opioide débil o coadyuvante)." : "Analgesia básica / medidas físicas.",
      };
    },
  },

  // ================= ENDOCRINOLOGÍA / NUTRICIÓN =================
  {
    id: "findrisc",
    nombre: "FINDRISC — Riesgo de Diabetes Tipo 2 a 10 años",
    subtitulo: "Cribado metabólico no invasivo",
    especialidades: ["Endocrinología", "Nutrición", "Medicina Interna", "Medicina General"],
    descripcion: "Estima el riesgo de desarrollar diabetes mellitus tipo 2 en los próximos 10 años.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
      { key: "imc", label: "IMC (kg/m²)", type: "number", step: "0.1", placeholder: "26.5" },
      { key: "cintura_alta", label: "Perímetro abdominal elevado (≥94 cm H / ≥80 cm M)", type: "boolean" },
      { key: "sedentario", label: "<30 min diarios de actividad física", type: "boolean" },
      { key: "hta", label: "Toma antihipertensivos regularmente", type: "boolean" },
      { key: "glucemia_previa", label: "Glucemia alterada previa", type: "boolean" },
      { key: "antecedentes", label: "Familiar de 1er grado con diabetes", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      const edad = Number(v.edad || 35);
      if (edad >= 64) pts += 4;
      else if (edad >= 55) pts += 3;
      else if (edad >= 45) pts += 2;
      const imc = Number(v.imc || 24);
      if (imc > 30) pts += 3;
      else if (imc >= 25) pts += 1;
      if (v.cintura_alta) pts += 3;
      if (v.sedentario) pts += 2;
      if (v.hta) pts += 2;
      if (v.glucemia_previa) pts += 5;
      if (v.antecedentes) pts += 5;
      const riesgo = pts >= 15 ? "alto" : pts >= 12 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 26`,
        riesgo,
        categoria: pts >= 20 ? "Muy Alto (50%)" : pts >= 15 ? "Alto (33%)" : pts >= 12 ? "Moderado (17%)" : "Bajo/Ligeramente elevado",
        interpretacion: `FINDRISC = ${pts} puntos.`,
        conducta: pts >= 12 ? "Solicitar HbA1c, glucemia en ayunas y plan nutricional intensivo." : "Reforzar alimentación saludable y ejercicio.",
      };
    },
  },
  {
    id: "homa_ir",
    nombre: "Índice HOMA-IR — Resistencia a la Insulina",
    subtitulo: "Cálculo metabólico glucosa × insulina",
    especialidades: ["Endocrinología", "Nutrición"],
    descripcion: "Calcula resistencia a la insulina con glucosa basal (mg/dL) e insulina basal (µU/mL).",
    campos: [
      { key: "glucosa", label: "Glucosa en ayunas (mg/dL)", type: "number", placeholder: "95" },
      { key: "insulina", label: "Insulina basal (µU/mL)", type: "number", step: "0.1", placeholder: "12" },
    ],
    calcular(v) {
      const g = Number(v.glucosa || 90);
      const ins = Number(v.insulina || 10);
      const homa = Number(((g * ins) / 405).toFixed(2));
      const riesgo = homa >= 3.0 ? "alto" : homa >= 2.5 ? "moderado" : "bajo";
      return {
        puntaje: `${homa}`,
        riesgo,
        categoria: homa >= 2.5 ? "Resistencia a la Insulina (≥2.5)" : "Sensibilidad Normal (<2.5)",
        interpretacion: `HOMA-IR = ${homa}.`,
        conducta: homa >= 2.5 ? "Plan nutricional bajo en carga glucémica, ejercicio de fuerza y valorar metformina." : "Sin resistencia significativa.",
      };
    },
  },

  // ================= GASTROENTEROLOGÍA =================
  {
    id: "child_pugh",
    nombre: "Child-Pugh — Pronóstico en Cirrosis Hepática",
    subtitulo: "Clasificación A, B o C",
    especialidades: ["Gastroenterología", "Medicina Interna"],
    descripcion: "Evalúa bilirrubina, albúmina, INR, ascitis y encefalopatía hepática.",
    campos: [
      { key: "bilirrubina", label: "Bilirrubina (1=<2, 2=2-3, 3=>3 mg/dL)", type: "number", min: 1, max: 3 },
      { key: "albumina", label: "Albúmina (1=>3.5, 2=2.8-3.5, 3=<2.8 g/dL)", type: "number", min: 1, max: 3 },
      { key: "inr", label: "INR (1=<1.7, 2=1.7-2.2, 3=>2.2)", type: "number", min: 1, max: 3 },
      { key: "ascitis", label: "Ascitis (1=Ausente, 2=Leve, 3=Moderada/Severa)", type: "number", min: 1, max: 3 },
      { key: "encef", label: "Encefalopatía (1=Ninguna, 2=Grado I-II, 3=Grado III-IV)", type: "number", min: 1, max: 3 },
    ],
    calcular(v) {
      const pts = Number(v.bilirrubina || 1) + Number(v.albumina || 1) + Number(v.inr || 1) + Number(v.ascitis || 1) + Number(v.encef || 1);
      const clase = pts >= 10 ? "C" : pts >= 7 ? "B" : "A";
      const riesgo = clase === "C" ? "critico" : clase === "B" ? "alto" : "bajo";
      return {
        puntaje: `${pts} pts (Clase ${clase})`,
        riesgo,
        categoria: `Child-Pugh Clase ${clase}`,
        interpretacion: `Puntaje ${pts}/15 (Clase ${clase}).`,
        conducta: clase !== "A" ? "Ajustar dosis de fármacos hepáticos y evaluar trasplante." : "Seguimiento hepatológico semestral.",
      };
    },
  },

  // ================= NEFROLOGÍA =================
  {
    id: "cockcroft_gault",
    nombre: "Cockcroft-Gault — Tasa de Filtración Glomerular",
    subtitulo: "Depuración estimada de creatinina (mL/min)",
    especialidades: ["Nefrología", "Medicina Interna", "Urología", "Cardiología"],
    descripcion: "Estima el aclaramiento de creatinina para estadificación KDIGO y ajuste de dosis.",
    campos: [
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
      { key: "peso", label: "Peso (kg)", type: "number", prefillFrom: "peso" },
      {
        key: "sexo",
        label: "Sexo",
        type: "select",
        prefillFrom: "sexo",
        options: [
          { label: "Masculino", value: "M" },
          { label: "Femenino", value: "F" },
        ],
      },
      { key: "creatinina", label: "Creatinina sérica (mg/dL)", type: "number", step: "0.01", placeholder: "1.0" },
    ],
    calcular(v) {
      const edad = Number(v.edad || 45);
      const peso = Number(v.peso || 70);
      const cr = Math.max(0.2, Number(v.creatinina || 1.0));
      let tfg = ((140 - edad) * peso) / (72 * cr);
      if (v.sexo === "F") tfg *= 0.85;
      const val = Math.round(tfg);
      const riesgo = val < 30 ? "critico" : val < 60 ? "alto" : val < 90 ? "moderado" : "bajo";
      const est = val >= 90 ? "G1 (Normal)" : val >= 60 ? "G2 (Leve)" : val >= 45 ? "G3a" : val >= 30 ? "G3b" : val >= 15 ? "G4 (Severo)" : "G5 (Fallo renal)";
      return {
        puntaje: `${val} mL/min`,
        riesgo,
        categoria: `Estadio KDIGO ${est}`,
        interpretacion: `TFG estimada = ${val} mL/min (${est}).`,
        conducta: val < 60 ? "Evitar nefrotóxicos (AINEs) y ajustar posología renal." : "Función renal conservada.",
      };
    },
  },

  // ================= UROLOGÍA =================
  {
    id: "ipss",
    nombre: "IPSS — Escala Internacional de Síntomas Prostáticos",
    subtitulo: "Severidad de hiperplasia prostática benigna (0-35)",
    especialidades: ["Urología"],
    descripcion: "Evalúa vaciamiento incompleto, frecuencia, intermitencia, urgencia, chorro débil, esfuerzo y nicturia.",
    campos: [
      { key: "s1", label: "Vaciado incompleto (0-5)", type: "number", min: 0, max: 5 },
      { key: "s2", label: "Frecuencia <2h (0-5)", type: "number", min: 0, max: 5 },
      { key: "s3", label: "Intermitencia (0-5)", type: "number", min: 0, max: 5 },
      { key: "s4", label: "Urgencia miccional (0-5)", type: "number", min: 0, max: 5 },
      { key: "s5", label: "Chorro débil (0-5)", type: "number", min: 0, max: 5 },
      { key: "s6", label: "Esfuerzo al iniciar (0-5)", type: "number", min: 0, max: 5 },
      { key: "s7", label: "Nicturia (veces/noche 0-5)", type: "number", min: 0, max: 5 },
    ],
    calcular(v) {
      const pts = [1, 2, 3, 4, 5, 6, 7].reduce((s, i) => s + Number(v[`s${i}`] || 0), 0);
      const riesgo = pts >= 20 ? "alto" : pts >= 8 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 35`,
        riesgo,
        categoria: pts >= 20 ? "Síntomas Severos (20-35)" : pts >= 8 ? "Moderados (8-19)" : "Leves (0-7)",
        interpretacion: `IPSS = ${pts}/35.`,
        conducta: pts >= 8 ? "Valorar alfa-bloqueante / inhibidor 5-AR y PSA + ecografía vesicoprostática." : "Vigilancia expectante.",
      };
    },
  },

  // ================= DERMATOLOGÍA & ALERGOLOGÍA =================
  {
    id: "scorad_simple",
    nombre: "SCORAD Simplificado — Dermatitis Atópica",
    subtitulo: "Extensión e intensidad cutánea",
    especialidades: ["Dermatología", "Alergología", "Pediatría"],
    descripcion: "Evalúa extensión corporal (%) y severidad de eritema, edema, excoriación y prurito.",
    campos: [
      { key: "area", label: "Área afectada (% superficie corporal 0-100)", type: "number", min: 0, max: 100 },
      { key: "intensidad", label: "Intensidad clínica global (0-18)", type: "number", min: 0, max: 18 },
      { key: "prurito", label: "Prurito + alteración del sueño (0-20)", type: "number", min: 0, max: 20 },
    ],
    calcular(v) {
      const sc = Number((Number(v.area || 0) / 5 + (7 * Number(v.intensidad || 0)) / 2 + Number(v.prurito || 0)).toFixed(1));
      const riesgo = sc >= 50 ? "alto" : sc >= 25 ? "moderado" : "bajo";
      return {
        puntaje: `${sc} / 103`,
        riesgo,
        categoria: sc >= 50 ? "Dermatitis Severa (≥50)" : sc >= 25 ? "Moderada (25-49)" : "Leve (<25)",
        interpretacion: `SCORAD = ${sc}.`,
        conducta: sc >= 25 ? "Emolientes intensivos + corticoide tópico / inhibidor calcineurina." : "Hidratación diaria y control de desencadenantes.",
      };
    },
  },

  // ================= CIRUGÍA / PODOLOGÍA / OTORRINOLARINGOLOGÍA / OFTALMOLOGÍA / ODONTOLOGÍA / ONCOLOGÍA =================
  {
    id: "alvarado",
    nombre: "Escala de Alvarado — Apendicitis Aguda",
    subtitulo: "Probabilidad diagnóstica en abdomen agudo",
    especialidades: ["Cirugía General", "Medicina General"],
    descripcion: "Evalúa migración del dolor, anorexia, náuseas, dolor en FID, rebote, fiebre y leucocitosis.",
    campos: [
      { key: "migracion", label: "Migración del dolor a FID (+1)", type: "boolean" },
      { key: "anorexia", label: "Anorexia (+1)", type: "boolean" },
      { key: "nauseas", label: "Náuseas o vómitos (+1)", type: "boolean" },
      { key: "dolor_fid", label: "Dolor en fosa ilíaca derecha (+2)", type: "boolean" },
      { key: "rebote", label: "Signo de Blumberg / rebote (+1)", type: "boolean" },
      { key: "fiebre", label: "Fiebre ≥37.3°C (+1)", type: "boolean" },
      { key: "leucos", label: "Leucocitosis >10.000/mm³ (+2)", type: "boolean" },
      { key: "desviacion", label: "Desviación a la izquierda / neutrofilia (+1)", type: "boolean" },
    ],
    calcular(v) {
      let pts = 0;
      if (v.migracion) pts += 1;
      if (v.anorexia) pts += 1;
      if (v.nauseas) pts += 1;
      if (v.dolor_fid) pts += 2;
      if (v.rebote) pts += 1;
      if (v.fiebre) pts += 1;
      if (v.leucos) pts += 2;
      if (v.desviacion) pts += 1;
      const riesgo = pts >= 7 ? "alto" : pts >= 5 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} / 10`,
        riesgo,
        categoria: pts >= 7 ? "Alta probabilidad de apendicitis (7-10)" : pts >= 5 ? "Probable / Indeterminado (5-6)" : "Baja probabilidad (0-4)",
        interpretacion: `Alvarado = ${pts}/10.`,
        conducta: pts >= 7 ? "Valoración quirúrgica urgente." : pts >= 5 ? "Ecografía / TAC abdominal y observación." : "Descartar otras causas de dolor abdominal.",
      };
    },
  },
  {
    id: "wagner",
    nombre: "Clasificación de Wagner — Pie Diabético",
    subtitulo: "Grado de lesión plantar (0 a 5)",
    especialidades: ["Podología", "Endocrinología", "Cirugía General"],
    descripcion: "Clasifica úlceras e infección en pie diabético.",
    campos: [
      {
        key: "grado",
        label: "Grado clínico observado",
        type: "select",
        options: [
          { label: "Grado 0: Pie de riesgo, sin úlcera abierta", value: "0" },
          { label: "Grado 1: Úlcera superficial sin tejido profundo", value: "1" },
          { label: "Grado 2: Úlcera profunda (tendón/cápsula), sin absceso ni osteomielitis", value: "2" },
          { label: "Grado 3: Úlcera profunda con absceso, osteomielitis o artritis séptica", value: "3" },
          { label: "Grado 4: Gangrena localizada (dedos o antepié)", value: "4" },
          { label: "Grado 5: Gangrena extensa de todo el pie", value: "5" },
        ],
      },
    ],
    calcular(v) {
      const g = Number(v.grado || 0);
      const riesgo = g >= 3 ? "critico" : g >= 1 ? "alto" : "bajo";
      return {
        puntaje: `Grado ${g}`,
        riesgo,
        categoria: `Wagner Grado ${g}`,
        interpretacion: `Lesión clasificada como Wagner Grado ${g}.`,
        conducta: g >= 3 ? "Hospitalización, antibioticoterapia IV, desbridamiento y cirugía vascular." : "Descarga plantar, curas y control glucémico estricto.",
      };
    },
  },
  {
    id: "centor",
    nombre: "Criterios de Centor (McIsaac) — Faringitis",
    subtitulo: "Probabilidad de Streptococcus pyogenes",
    especialidades: ["Otorrinolaringología", "Medicina General", "Pediatría"],
    descripcion: "Evita prescripción innecesaria de antibióticos en faringoamigdalitis aguda.",
    campos: [
      { key: "fiebre", label: "Fiebre >38°C (+1)", type: "boolean" },
      { key: "sin_tos", label: "Ausencia de tos (+1)", type: "boolean" },
      { key: "adenopatia", label: "Adenopatías cervicales anteriores dolorosas (+1)", type: "boolean" },
      { key: "exudado", label: "Exudado o hipertrofia amigdalina (+1)", type: "boolean" },
      { key: "edad", label: "Edad (años)", type: "number", prefillFrom: "edad" },
    ],
    calcular(v) {
      let pts = 0;
      if (v.fiebre) pts += 1;
      if (v.sin_tos) pts += 1;
      if (v.adenopatia) pts += 1;
      if (v.exudado) pts += 1;
      const edad = Number(v.edad || 25);
      if (edad < 15) pts += 1;
      else if (edad >= 45) pts -= 1;
      const riesgo = pts >= 4 ? "alto" : pts >= 2 ? "moderado" : "bajo";
      return {
        puntaje: `${pts} pts`,
        riesgo,
        categoria: pts >= 4 ? "Alta probabilidad estreptocócica (≥4)" : pts >= 2 ? "Probabilidad intermedia (2-3)" : "Viral probable (≤1)",
        interpretacion: `Centor-McIsaac = ${pts}.`,
        conducta: pts >= 4 ? "Antibioticoterapia empírica (amoxicilina/penicilina)." : pts >= 2 ? "Test rápido estreptocócico antes de antibiótico." : "Tratamiento sintomático sin antibiótico.",
      };
    },
  },
  {
    id: "osdi",
    nombre: "OSDI — Índice de Enfermedad de Ojo Seco",
    subtitulo: "Severidad de síntomas oculares",
    especialidades: ["Oftalmología"],
    descripcion: "Evalúa fotofobia, ardor, visión borrosa e impacto en actividades diarias.",
    campos: [
      { key: "sintomas", label: "Suma de síntomas oculares (0-20)", type: "number", min: 0, max: 20 },
      { key: "limitacion", label: "Limitación funcional lectura/pantallas (0-16)", type: "number", min: 0, max: 16 },
      { key: "preguntas", label: "Número de ítems respondidos (1-12)", type: "number", min: 1, max: 12, placeholder: "9" },
    ],
    calcular(v) {
      const n = Math.max(1, Number(v.preguntas || 9));
      const score = Math.min(100, Math.round(((Number(v.sintomas || 0) + Number(v.limitacion || 0)) * 25) / n));
      const riesgo = score >= 33 ? "alto" : score >= 13 ? "moderado" : "bajo";
      return {
        puntaje: `${score} / 100`,
        riesgo,
        categoria: score >= 33 ? "Ojo Seco Severo (33-100)" : score >= 23 ? "Moderado (23-32)" : score >= 13 ? "Leve (13-22)" : "Normal (0-12)",
        interpretacion: `OSDI = ${score}/100.`,
        conducta: score >= 13 ? "Lubricantes sin conservantes e higiene palpebral." : "Sin patología significativa.",
      };
    },
  },
  {
    id: "ecog",
    nombre: "ECOG — Estado Funcional Oncológico",
    subtitulo: "Performance Status (0 a 5)",
    especialidades: ["Oncología", "Medicina Interna"],
    descripcion: "Determina la capacidad funcional y tolerancia a tratamientos sistémicos.",
    campos: [
      {
        key: "grado",
        label: "Grado ECOG",
        type: "select",
        options: [
          { label: "0 - Completamente activo, sin restricciones", value: "0" },
          { label: "1 - Restringido para actividad física intensa, ambulatorio", value: "1" },
          { label: "2 - Ambulatorio y autocuidado, >50% del día levantado", value: "2" },
          { label: "3 - Autocuidado limitado, >50% del día en cama/silla", value: "3" },
          { label: "4 - Totalmente incapacitado, 100% en cama", value: "4" },
        ],
      },
    ],
    calcular(v) {
      const g = Number(v.grado || 0);
      const riesgo = g >= 3 ? "alto" : g === 2 ? "moderado" : "bajo";
      return {
        puntaje: `ECOG ${g}`,
        riesgo,
        categoria: `ECOG ${g}`,
        interpretacion: `Estado funcional ECOG ${g}.`,
        conducta: g <= 2 ? "Apto para evaluar tratamiento activo según protocolo." : "Priorizar cuidados paliativos y soporte sintomático.",
      };
    },
  },
];

export function obtenerEscalasPorEspecialidad(especialidad) {
  if (!especialidad) return ESCALAS_CLINICAS.slice(0, 6);
  const norm = String(especialidad).toLowerCase().trim();
  const exactas = ESCALAS_CLINICAS.filter((e) =>
    e.especialidades.some((sp) => sp.toLowerCase() === norm || norm.includes(sp.toLowerCase()) || sp.toLowerCase().includes(norm))
  );
  if (exactas.length > 0) return exactas;
  // Fallback universal para especialidades sin escala específica
  return ESCALAS_CLINICAS.filter((e) => ["eva_dolor", "framingham_10y", "qsofa", "glasgow"].includes(e.id));
}

export function prefillValoresEscala(escala, signos = {}, paciente = {}) {
  const out = {};
  const edad = calcularEdad(paciente?.fecha_nacimiento);
  const pas = parseSistolica(signos?.tension_arterial);
  const sexoRaw = String(paciente?.sexo || paciente?.genero || "").toUpperCase();
  const sexo = sexoRaw.startsWith("F") ? "F" : sexoRaw.startsWith("M") ? "M" : undefined;

  for (const c of escala.campos || []) {
    if (c.prefillFrom === "edad" && edad !== null) out[c.key] = edad;
    else if (c.prefillFrom === "sexo" && sexo) out[c.key] = sexo;
    else if (c.prefillFrom === "presion_sistolica" && pas !== null) out[c.key] = pas;
    else if (c.prefillFrom === "frecuencia_cardiaca" && signos?.frecuencia_cardiaca) out[c.key] = Number(signos.frecuencia_cardiaca);
    else if (c.prefillFrom === "peso" && signos?.peso) out[c.key] = Number(signos.peso);
    else if (c.type === "boolean") out[c.key] = false;
    else if (c.type === "select" && c.options?.length) out[c.key] = c.options[0].value;
    else out[c.key] = "";
  }
  return out;
}
