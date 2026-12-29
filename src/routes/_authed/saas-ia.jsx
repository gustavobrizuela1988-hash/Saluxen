import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, Pencil, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";

export const Route = createFileRoute("/_authed/saas-ia")({ component: SaasIA });

const DISPARADORES = [
  "Nuevo Lead (Meta Ads / Web)",
  "Cita agendada (48h antes)",
  "Cita agendada (24h antes)",
  "Demo agendada (2h antes)",
  "Propuesta enviada sin respuesta (48h)",
  "Post-consulta (24h después)",
  "Renovación próxima (5 días antes)",
];

const CANALES = ["WhatsApp Cloud API", "Correo electrónico", "WhatsApp + Correo"];

const REGLAS_INICIALES = [
  {
    nombre: "Calificador IA para Pediatras (Meta Ads)",
    disparador: "Nuevo Lead (Meta Ads / Web)",
    canal: "WhatsApp Cloud API",
    desc: "Responde en <30s por WhatsApp preguntando número de consultorios, volumen de pacientes y si manejan esquema de vacunas.",
    plantilla: "Hola Dr(a). {NOMBRE}, gracias por escribir a Saluxen. ¿Cuántos consultorios maneja y qué especialidad atiende?",
    activa: true,
    disparos: 142,
  },
  {
    nombre: "Recordatorio automático de Cita (48h y 24h antes)",
    disparador: "Cita agendada (48h antes)",
    canal: "WhatsApp Cloud API",
    desc: "Envía confirmación automática por WhatsApp 48 horas y 24 horas antes de la cita programada en cualquier clínica.",
    plantilla: "Hola {PACIENTE}, le recordamos su cita con {MEDICO} el {FECHA} a las {HORA}.",
    activa: true,
    disparos: 64,
  },
  {
    nombre: "Seguimiento de Propuesta Enviada (48h)",
    disparador: "Propuesta enviada sin respuesta (48h)",
    canal: "WhatsApp + Correo",
    desc: "Reactiva leads que recibieron cotización de Clínica Integral o Hospital/Red sin respuesta.",
    plantilla: "Hola Dr(a). {NOMBRE}, ¿tuvo oportunidad de revisar la propuesta de Saluxen para su clínica?",
    activa: false,
    disparos: 19,
  },
];

const VACIO = {
  nombre: "",
  disparador: DISPARADORES[0],
  canal: CANALES[0],
  desc: "",
  plantilla: "",
  activa: true,
};

function SaasIA() {
  const [reglas, setReglas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(VACIO);

  const cargar = async () => {
    setCargando(true);
    try {
      const page = await base44.entities.AutomatizacionSaaS.list({ sort: "-created_date", limit: 100 });
      let items = page?.items || [];
      if (items.length === 0) {
        items = await base44.entities.AutomatizacionSaaS.bulkCreate(REGLAS_INICIALES);
      }
      setReglas(items);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const abrirNueva = () => {
    setEditando(null);
    setForm(VACIO);
    setModalOpen(true);
  };

  const abrirEditar = (r) => {
    setEditando(r);
    setForm({
      nombre: r.nombre || "",
      disparador: r.disparador || DISPARADORES[0],
      canal: r.canal || CANALES[0],
      desc: r.desc || "",
      plantilla: r.plantilla || "",
      activa: Boolean(r.activa),
    });
    setModalOpen(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    if (editando) {
      const upd = await base44.entities.AutomatizacionSaaS.update(editando.id, form);
      setReglas((prev) => prev.map((r) => (r.id === editando.id ? { ...r, ...form, ...(upd || {}) } : r)));
      toast.success("Automatización actualizada.");
    } else {
      const creado = await base44.entities.AutomatizacionSaaS.create({ ...form, disparos: 0 });
      setReglas((prev) => [creado, ...prev]);
      toast.success("Nueva automatización creada.");
    }
    setModalOpen(false);
  };

  const toggle = async (r) => {
    const nueva = !r.activa;
    await base44.entities.AutomatizacionSaaS.update(r.id, { activa: nueva });
    setReglas((prev) => prev.map((x) => (x.id === r.id ? { ...x, activa: nueva } : x)));
    toast.success("Estado de automatización actualizado.");
  };

  const eliminar = async (r) => {
    if (!window.confirm(`¿Eliminar la automatización "${r.nombre}"?`)) return;
    await base44.entities.AutomatizacionSaaS.delete(r.id);
    setReglas((prev) => prev.filter((x) => x.id !== r.id));
    toast.success("Automatización eliminada.");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Motor Comercial & Marketing Inteligente"
        title="IA & Automatizaciones"
        description="Crea, edita y gestiona flujos automáticos de marketing, calificación de leads y recordatorios sin código."
      >
        <Button onClick={abrirNueva}>
          <Plus className="h-3.5 w-3.5" /> Nueva automatización
        </Button>
      </PageHeader>

      {cargando ? (
        <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {reglas.map((r, i) => (
            <div key={r.id} className="surface flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/15 text-amber-700">
                    {i % 3 === 0 ? <Bot className="h-4 w-4" /> : i % 3 === 1 ? <Zap className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => abrirEditar(r)}
                      className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      title="Editar automatización"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminar(r)}
                      className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      title="Eliminar automatización"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Switch checked={Boolean(r.activa)} onCheckedChange={() => toggle(r)} />
                  </div>
                </div>
                <h3 className="mt-3 text-[14px] font-semibold">{r.nombre}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">{r.disparador}</span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{r.canal}</span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{r.desc}</p>
                {r.plantilla && (
                  <p className="mt-2 rounded-lg border border-border bg-secondary/40 p-2 text-[11px] italic text-foreground/80">
                    “{r.plantilla}”
                  </p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[11px]">
                <span className="text-muted-foreground">Ejecuciones: <strong>{r.disparos || 0}</strong></span>
                <span className={r.activa ? "font-semibold text-emerald-700" : "text-muted-foreground"}>
                  {r.activa ? "Activa" : "Pausada"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar automatización" : "Nueva automatización de marketing / IA"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={guardar} className="space-y-3">
            <Field label="Nombre de la automatización">
              <TextInput value={form.nombre} onChange={set("nombre")} placeholder="Ej. Campaña Reactivación Pacientes 30 días" required />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Disparador">
                <Select value={form.disparador} onChange={set("disparador")}>
                  {DISPARADORES.map((d) => <option key={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Canal de envío">
                <Select value={form.canal} onChange={set("canal")}>
                  {CANALES.map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Descripción / Regla">
              <TextArea rows={2} value={form.desc} onChange={set("desc")} placeholder="Explica cuándo y a quién se envía…" />
            </Field>
            <Field label="Mensaje / Plantilla automática" hint="Variables sugeridas: {NOMBRE}, {PACIENTE}, {FECHA}, {HORA}, {MEDICO}">
              <TextArea rows={3} value={form.plantilla} onChange={set("plantilla")} placeholder="Hola {NOMBRE}, te escribimos de Saluxen…" />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button type="submit">{editando ? "Guardar cambios" : "Crear automatización"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
