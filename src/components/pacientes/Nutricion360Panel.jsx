import { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { AlertTriangle, Apple, CheckCircle2, FileDown, MessageCircle, Plus, Scale, ShoppingCart, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import { enviarWhatsAppReal } from "@/lib/whatsappSend";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";

const PLANTILLAS_OBJETIVO = {
  "Déficit calórico": {
    desayuno: "2 huevos revueltos + 1 rebanada pan integral + 1 taza fresas",
    merienda_am: "1 yogur griego natural + 10 almendras",
    almuerzo: "150g pechuga a la plancha + 1/2 taza arroz integral + ensalada verde abundante",
    merienda_pm: "1 manzana + 1 cda mantequilla de maní",
    cena: "150g pescado al horno + vegetales al vapor + 1/2 aguacate",
  },
  "Aumento muscular": {
    desayuno: "3 huevos + 1 taza avena con leche/bebida vegetal + 1 cambur",
    merienda_am: "Batido proteico + 30g frutos secos",
    almuerzo: "200g carne magra/pollo + 1.5 tazas arroz o pasta + vegetales",
    merienda_pm: "Sándwich integral de pavo y queso blanco",
    cena: "180g salmón/pollo + 200g batata asada + ensalada",
  },
  Embarazo: {
    desayuno: "Tortilla de 2 huevos con espinaca + 1 arepa integral + fruta fresca",
    merienda_am: "1 vaso yogur pasteurizado + nueces",
    almuerzo: "150g carne/pollo bien cocido + lentejas + arroz + ensalada lavada",
    merienda_pm: "Fruta picada + queso fresco",
    cena: "Crema de auyama + 130g pollo desmechado + casabe/pan",
  },
  Patologías: {
    desayuno: "Avena cocida en agua + clara de huevo + pera sin piel",
    merienda_am: "Gelatina sin azúcar + compota natural",
    almuerzo: "140g pescado blanco + puré de calabacín y papa + aceite de oliva",
    merienda_pm: "Té de manzanilla + 4 galletas integrales bajas en sodio",
    cena: "Sopa de verduras + 120g pechuga de pollo a la plancha",
  },
  Pediatría: {
    desayuno: "1 huevo + 1 mini arepa + fruta en trozos",
    merienda_am: "Yogur natural + fruta",
    almuerzo: "90g carne/pollo + arroz/puré + brócoli/zanahoria",
    merienda_pm: "Panqueca de avena y cambur",
    cena: "Tortilla suave + crema de vegetales",
  },
};

const INTERCAMBIOS_TEXTO =
  "Equivalencias rápidas: 1 porción proteína = 30g pollo/pescado/carne o 1 huevo · 1 carbohidrato = 1/2 taza arroz/pasta o 1 rebanada pan · 1 grasa = 1 cdita aceite oliva o 1/4 aguacate.";

export default function Nutricion360Panel({ paciente, citas = [], onUpdated }) {
  const [tab, setTab] = useState("historia");
  const [historia, setHistoria] = useState(() => ({
    antecedentes: "",
    medicamentos_suplementos: "",
    laboratorios: "",
    agua_litros: "2",
    sueno_horas: "7",
    estres: "Medio",
    actividad_fisica: "Moderada",
    digestion: "Normal",
    intolerancias: "",
    recordatorio_24h: "",
    preferencias_aversiones: "",
    presupuesto_cocina: "Cocina en casa",
    embarazo: false,
    ...(paciente?.historia_nutricion || {}),
  }));

  const [antro, setAntro] = useState({
    peso_kg: "",
    talla_cm: "",
    meta_peso_kg: "",
    grasa_pct: "",
    masa_muscular_kg: "",
    grasa_visceral: "",
    agua_pct: "",
    edad_metabolica: "",
    cintura_cm: "",
    cadera_cm: "",
    brazo_cm: "",
    muslo_cm: "",
    pecho_cm: "",
    pliegues_isak: "",
  });
  const [historialAntro, setHistorialAntro] = useState([]);

  const [plan, setPlan] = useState({
    objetivo: "Déficit calórico",
    calorias: "1800",
    equivalencias: INTERCAMBIOS_TEXTO,
    desayuno: PLANTILLAS_OBJETIVO["Déficit calórico"].desayuno,
    merienda_am: PLANTILLAS_OBJETIVO["Déficit calórico"].merienda_am,
    almuerzo: PLANTILLAS_OBJETIVO["Déficit calórico"].almuerzo,
    merienda_pm: PLANTILLAS_OBJETIVO["Déficit calórico"].merienda_pm,
    cena: PLANTILLAS_OBJETIVO["Déficit calórico"].cena,
    aprobado: false,
  });

  const [checkins, setCheckins] = useState([]);
  const [checkinForm, setCheckinForm] = useState({ peso_kg: "", adherencia_pct: "85", energia: "8", dolor: "2", notas: "" });

  useEffect(() => {
    if (!paciente?.id) return;
    base44.entities.Antropometria.filter({ paciente_id: paciente.id }, "-fecha", 30)
      .then((res) => setHistorialAntro(Array.isArray(res) ? res : []))
      .catch(() => {});
    base44.entities.CheckinNutricion.filter({ paciente_id: paciente.id }, "-fecha", 30)
      .then((res) => setCheckins(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, [paciente?.id]);

  const edad = useMemo(() => {
    if (!paciente?.fecha_nacimiento) return null;
    const nac = new Date(paciente.fecha_nacimiento);
    if (Number.isNaN(nac.getTime())) return null;
    return Math.floor((Date.now() - nac.getTime()) / (365.25 * 86400000));
  }, [paciente?.fecha_nacimiento]);

  const esPediatriaOEmbarazo = Boolean(historia.embarazo || (edad !== null && edad < 18));

  const guardarHistoria = async (e) => {
    e.preventDefault();
    await base44.entities.Paciente.update(paciente.id, { historia_nutricion: historia });
    onUpdated?.({ ...paciente, historia_nutricion: historia });
    toast.success("Historia dietética guardada.");
  };

  const registrarAntro = async (e) => {
    e.preventDefault();
    const peso = Number(antro.peso_kg || 0);
    const tallaM = Number(antro.talla_cm || 0) / 100;
    const imc = peso > 0 && tallaM > 0 ? Number((peso / (tallaM * tallaM)).toFixed(1)) : null;
    const reg = await base44.entities.Antropometria.create(
      await conCentro({
        ...antro,
        paciente_id: paciente.id,
        imc,
        fecha: new Date().toISOString().slice(0, 10),
      })
    );
    setHistorialAntro((p) => [reg, ...p]);
    toast.success("Medición antropométrica registrada.");
  };

  const alertasAlergia = useMemo(() => {
    const raw = `${paciente?.alergias_criticas || ""} ${historia.intolerancias || ""}`
      .toLowerCase()
      .split(/[,;\s]+/)
      .filter((w) => w.length > 3);
    const textoPlan = `${plan.desayuno} ${plan.merienda_am} ${plan.almuerzo} ${plan.merienda_pm} ${plan.cena}`.toLowerCase();
    return Array.from(new Set(raw.filter((al) => textoPlan.includes(al))));
  }, [paciente?.alergias_criticas, historia.intolerancias, plan]);

  const listaCompras = useMemo(() => {
    const partes = [plan.desayuno, plan.merienda_am, plan.almuerzo, plan.merienda_pm, plan.cena]
      .join(" + ")
      .split(/[+,;\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    return Array.from(new Set(partes));
  }, [plan]);

  const exportarPdfPlan = () => {
    if (!plan.aprobado) {
      toast.error("El profesional debe marcar como aprobado el plan antes de exportar/enviar.");
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text(`Plan Alimentario · ${paciente?.nombre_completo || ""}`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Objetivo: ${plan.objetivo} · Calorías est.: ${plan.calorias} kcal`, 14, 26);
    let y = 36;
    [
      ["Desayuno", plan.desayuno],
      ["Merienda AM", plan.merienda_am],
      ["Almuerzo", plan.almuerzo],
      ["Merienda PM", plan.merienda_pm],
      ["Cena", plan.cena],
      ["Intercambios", plan.equivalencias],
      ["Lista de compras", listaCompras.join(", ")],
    ].forEach(([tit, body]) => {
      doc.setFont(undefined, "bold");
      doc.text(tit, 14, y);
      doc.setFont(undefined, "normal");
      const lines = doc.splitTextToSize(String(body || ""), 180);
      doc.text(lines, 14, y + 5);
      y += 8 + lines.length * 5;
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
    });
    doc.save(`Plan-Nutricional-${(paciente?.nombre_completo || "paciente").replace(/\s+/g, "-")}.pdf`);
  };

  const enviarPlanWhatsapp = async () => {
    if (!plan.aprobado) {
      toast.error("Aprueba el plan antes de enviarlo por WhatsApp.");
      return;
    }
    const msg = `Hola ${paciente?.nombre_completo}, aquí tienes tu Plan Alimentario (${plan.objetivo}):\n- Desayuno: ${plan.desayuno}\n- Almuerzo: ${plan.almuerzo}\n- Cena: ${plan.cena}`;
    await enviarWhatsAppReal({ telefono: paciente?.telefono, mensaje: msg });
  };

  const guardarCheckin = async (e) => {
    e.preventDefault();
    const reg = await base44.entities.CheckinNutricion.create(
      await conCentro({
        ...checkinForm,
        paciente_id: paciente.id,
        fecha: new Date().toISOString().slice(0, 10),
      })
    );
    setCheckins((p) => [reg, ...p]);
    setCheckinForm({ peso_kg: "", adherencia_pct: "85", energia: "8", dolor: "2", notas: "" });
    toast.success("Check-in registrado.");
  };

  const ultima = historialAntro[0];
  const anterior = historialAntro[1];
  const sesionesCabina = citas.filter((c) => /cabina|spa|masaje|drenaje/i.test(`${c.tipo_atencion} ${c.especialidad} ${c.servicio_nombre}`));

  return (
    <div className="surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <Apple className="h-4 w-4 text-primary" /> Nutrición 360° & Integración Multiespecialidad
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            Historia dietética, antropometría, planes alimentarios con lista de compras y cruce con sesiones de cabina.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ["historia", "Historia Dietética"],
            ["antro", "Antropometría"],
            ["plan", "Plan Alimentario"],
            ["checkins", "Seguimiento / Cruce"],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${tab === id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {tab === "historia" && (
        <form onSubmit={guardarHistoria} className="grid gap-3 sm:grid-cols-3">
          <Field label="Antecedentes y patologías">
            <TextInput value={historia.antecedentes} onChange={(e) => setHistoria((h) => ({ ...h, antecedentes: e.target.value }))} />
          </Field>
          <Field label="Medicamentos y suplementos">
            <TextInput value={historia.medicamentos_suplementos} onChange={(e) => setHistoria((h) => ({ ...h, medicamentos_suplementos: e.target.value }))} />
          </Field>
          <Field label="Laboratorios (glucosa, lípidos, tiroides, hierro)">
            <TextInput value={historia.laboratorios} onChange={(e) => setHistoria((h) => ({ ...h, laboratorios: e.target.value }))} />
          </Field>
          <Field label="Agua (L/día) / Sueño (h)">
            <div className="grid grid-cols-2 gap-1.5">
              <TextInput value={historia.agua_litros} onChange={(e) => setHistoria((h) => ({ ...h, agua_litros: e.target.value }))} placeholder="Agua L" />
              <TextInput value={historia.sueno_horas} onChange={(e) => setHistoria((h) => ({ ...h, sueno_horas: e.target.value }))} placeholder="Sueño h" />
            </div>
          </Field>
          <Field label="Estrés / Actividad física">
            <div className="grid grid-cols-2 gap-1.5">
              <Select value={historia.estres} onChange={(e) => setHistoria((h) => ({ ...h, estres: e.target.value }))}>
                <option>Bajo</option><option>Medio</option><option>Alto</option>
              </Select>
              <Select value={historia.actividad_fisica} onChange={(e) => setHistoria((h) => ({ ...h, actividad_fisica: e.target.value }))}>
                <option>Sedentario</option><option>Ligera</option><option>Moderada</option><option>Intensa</option>
              </Select>
            </div>
          </Field>
          <Field label="Digestión / Alergias e intolerancias">
            <TextInput value={historia.intolerancias} onChange={(e) => setHistoria((h) => ({ ...h, intolerancias: e.target.value }))} placeholder="Ej. lactosa, gluten, maní" />
          </Field>
          <Field label="Recordatorio de 24 horas" className="sm:col-span-2">
            <TextArea rows={2} value={historia.recordatorio_24h} onChange={(e) => setHistoria((h) => ({ ...h, recordatorio_24h: e.target.value }))} />
          </Field>
          <Field label="Preferencias, aversiones y cocina/presupuesto">
            <TextArea rows={2} value={historia.preferencias_aversiones} onChange={(e) => setHistoria((h) => ({ ...h, preferencias_aversiones: e.target.value }))} />
          </Field>
          <label className="sm:col-span-2 flex items-center gap-2 text-[12px]">
            <input type="checkbox" checked={Boolean(historia.embarazo)} onChange={(e) => setHistoria((h) => ({ ...h, embarazo: e.target.checked }))} />
            Paciente en embarazo (desactiva rangos de IMC de adulto)
          </label>
          <div className="flex justify-end">
            <Button type="submit">Guardar historia dietética</Button>
          </div>
        </form>
      )}

      {tab === "antro" && (
        <div className="space-y-4">
          {esPediatriaOEmbarazo && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
              ⚠️ Paciente pediátrico o en embarazo: los rangos estándar de IMC de adulto no aplican y quedan desactivados.
            </div>
          )}
          <form onSubmit={registrarAntro} className="grid gap-2.5 sm:grid-cols-4">
            <Field label="Peso (kg)"><TextInput type="number" step="0.1" value={antro.peso_kg} onChange={(e) => setAntro((a) => ({ ...a, peso_kg: e.target.value }))} required /></Field>
            <Field label="Talla (cm)"><TextInput type="number" step="0.1" value={antro.talla_cm} onChange={(e) => setAntro((a) => ({ ...a, talla_cm: e.target.value }))} /></Field>
            <Field label="Meta peso (kg)"><TextInput type="number" step="0.1" value={antro.meta_peso_kg} onChange={(e) => setAntro((a) => ({ ...a, meta_peso_kg: e.target.value }))} /></Field>
            <Field label="% Grasa / Músculo (kg)">
              <div className="grid grid-cols-2 gap-1">
                <TextInput type="number" step="0.1" placeholder="%G" value={antro.grasa_pct} onChange={(e) => setAntro((a) => ({ ...a, grasa_pct: e.target.value }))} />
                <TextInput type="number" step="0.1" placeholder="Musc" value={antro.masa_muscular_kg} onChange={(e) => setAntro((a) => ({ ...a, masa_muscular_kg: e.target.value }))} />
              </div>
            </Field>
            <Field label="Grasa visceral / Agua % / Edad met.">
              <div className="grid grid-cols-3 gap-1">
                <TextInput type="number" placeholder="Visc" value={antro.grasa_visceral} onChange={(e) => setAntro((a) => ({ ...a, grasa_visceral: e.target.value }))} />
                <TextInput type="number" placeholder="Agua%" value={antro.agua_pct} onChange={(e) => setAntro((a) => ({ ...a, agua_pct: e.target.value }))} />
                <TextInput type="number" placeholder="EdadM" value={antro.edad_metabolica} onChange={(e) => setAntro((a) => ({ ...a, edad_metabolica: e.target.value }))} />
              </div>
            </Field>
            <Field label="Perímetros Cintura / Cadera (cm)">
              <div className="grid grid-cols-2 gap-1">
                <TextInput type="number" placeholder="Cintura" value={antro.cintura_cm} onChange={(e) => setAntro((a) => ({ ...a, cintura_cm: e.target.value }))} />
                <TextInput type="number" placeholder="Cadera" value={antro.cadera_cm} onChange={(e) => setAntro((a) => ({ ...a, cadera_cm: e.target.value }))} />
              </div>
            </Field>
            <Field label="Brazo / Muslo / Pecho (cm)">
              <div className="grid grid-cols-3 gap-1">
                <TextInput type="number" placeholder="Brazo" value={antro.brazo_cm} onChange={(e) => setAntro((a) => ({ ...a, brazo_cm: e.target.value }))} />
                <TextInput type="number" placeholder="Muslo" value={antro.muslo_cm} onChange={(e) => setAntro((a) => ({ ...a, muslo_cm: e.target.value }))} />
                <TextInput type="number" placeholder="Pecho" value={antro.pecho_cm} onChange={(e) => setAntro((a) => ({ ...a, pecho_cm: e.target.value }))} />
              </div>
            </Field>
            <Field label="Pliegues ISAK (opcional)">
              <TextInput value={antro.pliegues_isak} onChange={(e) => setAntro((a) => ({ ...a, pliegues_isak: e.target.value }))} placeholder="Tri/Sub/Supra" />
            </Field>
            <div className="sm:col-span-4 flex justify-end">
              <Button type="submit"><Scale className="h-3.5 w-3.5" /> Registrar antropometría</Button>
            </div>
          </form>

          {ultima && (
            <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-border bg-secondary/30 p-3 text-[12px]">
              <div><p className="text-muted-foreground">Visita actual ({ultima.fecha})</p><p className="font-bold text-primary text-base">{ultima.peso_kg} kg {ultima.grasa_pct ? `· ${ultima.grasa_pct}% grasa` : ""}</p></div>
              <div><p className="text-muted-foreground">Visita anterior</p><p className="font-semibold">{anterior ? `${anterior.peso_kg} kg (${anterior.fecha})` : "Primera medición"}</p></div>
              <div><p className="text-muted-foreground">Meta inicial</p><p className="font-semibold">{ultima.meta_peso_kg ? `${ultima.meta_peso_kg} kg` : "Sin definir"}</p></div>
            </div>
          )}
        </div>
      )}

      {tab === "plan" && (
        <div className="space-y-3">
          {alertasAlergia.length > 0 && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Alerta de alergia/intolerancia detectada en el plan: {alertasAlergia.join(", ")}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plantilla por objetivo">
              <Select
                value={plan.objetivo}
                onChange={(e) => {
                  const obj = e.target.value;
                  const tpl = PLANTILLAS_OBJETIVO[obj] || {};
                  setPlan((p) => ({ ...p, objetivo: obj, ...tpl, aprobado: false }));
                }}
              >
                {Object.keys(PLANTILLAS_OBJETIVO).map((o) => <option key={o}>{o}</option>)}
              </Select>
            </Field>
            <Field label="Calorías objetivo (kcal)">
              <TextInput value={plan.calorias} onChange={(e) => setPlan((p) => ({ ...p, calorias: e.target.value }))} />
            </Field>
            {["desayuno", "merienda_am", "almuerzo", "merienda_pm", "cena"].map((t) => (
              <Field key={t} label={t.replace("_", " ").toUpperCase()}>
                <TextArea rows={2} value={plan[t]} onChange={(e) => setPlan((p) => ({ ...p, [t]: e.target.value, aprobado: false }))} />
              </Field>
            ))}
            <Field label="Tabla de intercambios">
              <TextArea rows={2} value={plan.equivalencias} onChange={(e) => setPlan((p) => ({ ...p, equivalencias: e.target.value }))} />
            </Field>
          </div>
          <div className="rounded-xl border border-border bg-secondary/25 p-3 text-[11.5px]">
            <p className="font-semibold flex items-center gap-1.5 mb-1"><ShoppingCart className="h-3.5 w-3.5 text-primary" /> Lista de compras automática ({listaCompras.length} ítems)</p>
            <p className="text-muted-foreground">{listaCompras.join(" · ")}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-[12px] font-semibold">
              <input type="checkbox" checked={plan.aprobado} onChange={(e) => setPlan((p) => ({ ...p, aprobado: e.target.checked }))} />
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Plan revisado y aprobado por el profesional
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={exportarPdfPlan}>
                <FileDown className="h-3.5 w-3.5" /> Exportar PDF
              </Button>
              <Button type="button" onClick={enviarPlanWhatsapp}>
                <MessageCircle className="h-3.5 w-3.5" /> Enviar por WhatsApp
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === "checkins" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-[12px] space-y-1">
            <p className="font-semibold flex items-center gap-1.5 text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Integración Nutrición ↔ Spa / Cabina en Ficha Única
            </p>
            <p className="text-muted-foreground">
              Sueño: <strong>{historia.sueno_horas || "—"}h</strong> · Actividad: <strong>{historia.actividad_fisica}</strong> · Sesiones de cabina registradas: <strong>{sesionesCabina.length}</strong>.
              {historia.actividad_fisica === "Intensa" && " Sugerencia: programar descarga muscular en cabina."}
              {paciente?.anamnesis_estetica?.cirugias_previas && " Sugerencia: ajustar aporte proteico para recuperación postoperatoria."}
            </p>
          </div>
          <form onSubmit={guardarCheckin} className="grid gap-2 sm:grid-cols-5 items-end">
            <Field label="Peso (kg)"><TextInput type="number" step="0.1" value={checkinForm.peso_kg} onChange={(e) => setCheckinForm((c) => ({ ...c, peso_kg: e.target.value }))} required /></Field>
            <Field label="Adherencia %"><TextInput type="number" value={checkinForm.adherencia_pct} onChange={(e) => setCheckinForm((c) => ({ ...c, adherencia_pct: e.target.value }))} /></Field>
            <Field label="Energía (1-10)"><TextInput type="number" value={checkinForm.energia} onChange={(e) => setCheckinForm((c) => ({ ...c, energia: e.target.value }))} /></Field>
            <Field label="Dolor (0-10)"><TextInput type="number" value={checkinForm.dolor} onChange={(e) => setCheckinForm((c) => ({ ...c, dolor: e.target.value }))} /></Field>
            <Button type="submit"><Plus className="h-3.5 w-3.5" /> Check-in</Button>
          </form>
          <div className="space-y-1.5">
            {checkins.map((ck) => (
              <div key={ck.id} className="flex justify-between rounded-lg border border-border px-3 py-2 text-[11.5px]">
                <span><strong>{ck.fecha}</strong> · Peso {ck.peso_kg} kg · Adherencia {ck.adherencia_pct}%</span>
                <span>Energía {ck.energia}/10 · Dolor {ck.dolor}/10</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
