import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";

const DEFAULT_ANAMNESIS = {
  origen_lead: "Instagram / Meta Ads",
  fitzpatrick: "III",
  tipo_piel: "Mixta",
  presion_preferida: "Media",
  medicamentos_actuales: "",
  isotretinoina: false,
  embarazo: false,
  marcapasos: false,
  implantes_metalicos: false,
  fotosensibilidad: false,
  cirugias_previas: "",
  zonas_prohibidas: "",
  objetivo: "",
};

export default function AnamnesisEsteticaPanel({ paciente, onUpdated }) {
  const [form, setForm] = useState(() => ({
    ...DEFAULT_ANAMNESIS,
    ...(paciente?.anamnesis_estetica || {}),
  }));
  const [guardando, setGuardando] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (k) => () => setForm((f) => ({ ...f, [k]: !f[k] }));

  const guardar = async (e) => {
    e.preventDefault();
    if (!paciente?.id) return;
    setGuardando(true);
    try {
      await base44.entities.Paciente.update(paciente.id, { anamnesis_estetica: form });
      onUpdated?.({ ...paciente, anamnesis_estetica: form });
      toast.success("Anamnesis estética / 360° guardada.");
    } finally {
      setGuardando(false);
    }
  };

  const alertas = [
    form.isotretinoina && "Isotretinoína",
    form.embarazo && "Embarazo",
    form.marcapasos && "Marcapasos",
    form.implantes_metalicos && "Implantes metálicos",
    form.fotosensibilidad && "Fotosensibilidad",
  ].filter(Boolean);

  return (
    <form onSubmit={guardar} className="surface p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> Ficha Estética & Preferencias 360°
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            Fototipo, cuidados especiales para aparatología, presión preferida, zonas prohibidas y objetivo del cliente.
          </p>
        </div>
        {alertas.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
            <ShieldAlert className="h-3.5 w-3.5" /> {alertas.join(" · ")}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Origen del lead">
          <Select value={form.origen_lead} onChange={set("origen_lead")}>
            <option>Instagram / Meta Ads</option>
            <option>Referido</option>
            <option>Google / Web</option>
            <option>Walk-in / Presencial</option>
            <option>Otro</option>
          </Select>
        </Field>
        <Field label="Fototipo Fitzpatrick">
          <Select value={form.fitzpatrick} onChange={set("fitzpatrick")}>
            {["I", "II", "III", "IV", "V", "VI"].map((f) => <option key={f}>{f}</option>)}
          </Select>
        </Field>
        <Field label="Tipo de piel">
          <Select value={form.tipo_piel} onChange={set("tipo_piel")}>
            {["Normal", "Seca", "Grasa", "Mixta", "Sensible"].map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Presión preferida">
          <Select value={form.presion_preferida} onChange={set("presion_preferida")}>
            {["Suave", "Media", "Firme", "Profunda"].map((p) => <option key={p}>{p}</option>)}
          </Select>
        </Field>
      </div>

      <div className="grid gap-2 sm:grid-cols-5">
        {[
          ["isotretinoina", "Uso de isotretinoína"],
          ["embarazo", "Embarazo / Lactancia"],
          ["marcapasos", "Marcapasos"],
          ["implantes_metalicos", "Implantes metálicos"],
          ["fotosensibilidad", "Fotosensibilidad"],
        ].map(([k, lbl]) => (
          <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2.5 py-2 text-[11.5px]">
            <input type="checkbox" checked={Boolean(form[k])} onChange={toggle(k)} />
            <span>{lbl}</span>
          </label>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cuidados / productos actuales">
          <TextInput value={form.medicamentos_actuales} onChange={set("medicamentos_actuales")} placeholder="Retinoides, ácidos, cremas activas, etc." />
        </Field>
        <Field label="Procedimientos previos / Tiempo de evolución">
          <TextInput value={form.cirugias_previas} onChange={set("cirugias_previas")} placeholder="Ej. Drenaje post-op hace 3 semanas" />
        </Field>
        <Field label="Zonas prohibidas (no tocar)">
          <TextInput value={form.zonas_prohibidas} onChange={set("zonas_prohibidas")} placeholder="Ej. Cervical derecha, cicatriz reciente" />
        </Field>
        <Field label="Objetivo del cliente">
          <TextInput value={form.objetivo} onChange={set("objetivo")} placeholder="Rejuvenecimiento, relajación, moldeamiento corporal…" />
        </Field>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={guardando}>
          <CheckCircle2 className="h-3.5 w-3.5" /> {guardando ? "Guardando…" : "Guardar Ficha 360°"}
        </Button>
      </div>
    </form>
  );
}
