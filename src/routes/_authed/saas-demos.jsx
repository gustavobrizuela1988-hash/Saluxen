import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck2, Pencil, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import NuevoLeadDialog from "@/components/saas/NuevoLeadDialog";
import { asegurarLeadsSaaS, COLUMNAS_PIPELINE, EMBUDOS, ORIGENES_LEAD } from "@/lib/saasData";
import { ESPECIALIDADES_BASE } from "@/lib/especialidades";
import { money } from "@/lib/clinica";

export const Route = createFileRoute("/_authed/saas-demos")({ component: SaasDemos });

function SaasDemos() {
  const [leads, setLeads] = useState([]);
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [editLead, setEditLead] = useState(null);
  const [formEdit, setFormEdit] = useState({});
  const [guardando, setGuardando] = useState(false);

  const cargar = () => asegurarLeadsSaaS().then(setLeads);
  useEffect(() => {
    cargar();
  }, []);

  const abrirFicha = (lead) => {
    setEditLead(lead);
    setFormEdit({
      nombre: lead.nombre || "",
      especialidad: lead.especialidad || "",
      consultorio: lead.consultorio || "",
      ciudad: lead.ciudad || "",
      telefono: lead.telefono || "",
      email: lead.email || "",
      origen: lead.origen || ORIGENES_LEAD[0],
      embudo: lead.embudo || EMBUDOS[0].id,
      etapa: lead.etapa || COLUMNAS_PIPELINE[0],
      mrr_estimado: String(lead.mrr_estimado ?? 59),
      fecha_demo: lead.fecha_demo || "",
      hora_demo: lead.hora_demo || "",
      responsable: lead.responsable || "",
      consultorios_num: String(lead.consultorios_num ?? 1),
      volumen_pacientes: String(lead.volumen_pacientes ?? 80),
    });
  };

  const setE = (k) => (e) => setFormEdit((f) => ({ ...f, [k]: e.target.value }));

  const guardarFicha = async (e) => {
    e.preventDefault();
    if (!editLead) return;
    setGuardando(true);
    try {
      const patch = {
        ...formEdit,
        mrr_estimado: Number(formEdit.mrr_estimado || 0),
        consultorios_num: Number(formEdit.consultorios_num || 1),
        volumen_pacientes: Number(formEdit.volumen_pacientes || 0),
      };
      await base44.entities.LeadMedico.update(editLead.id, patch);
      setLeads((prev) => prev.map((l) => (l.id === editLead.id ? { ...l, ...patch } : l)));
      setEditLead(null);
      toast.success("Ficha del lead actualizada en todo el CRM.");
    } finally {
      setGuardando(false);
    }
  };

  const demos = leads.filter((l) => l.fecha_demo).sort((a, b) => a.fecha_demo.localeCompare(b.fecha_demo));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Captación y Agenda Comercial"
        title="Leads Médicos & Demos"
        description="Haz clic en cualquier lead o demo para abrir su ficha completa y editar sus datos."
      >
        <Button onClick={() => setNuevoOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Nuevo Lead Médico
        </Button>
      </PageHeader>

      <section className="surface p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[14px] font-semibold">
          <CalendarCheck2 className="h-4 w-4 text-amber-600" /> Demos / R1 Agendadas ({demos.length})
        </h2>
        {demos.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">Sin demos agendadas por ahora.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {demos.map((d) => (
              <div
                key={d.id}
                onClick={() => abrirFicha(d)}
                className="cursor-pointer rounded-xl border border-border p-3.5 transition-colors hover:border-amber-500/50 hover:bg-secondary/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-amber-700">{d.fecha_demo} · {d.hora_demo || "Por definir"}</p>
                  <Pencil className="h-3 w-3 text-muted-foreground" />
                </div>
                <p className="mt-1 text-[13.5px] font-semibold">{d.nombre}</p>
                <p className="text-[11.5px] text-muted-foreground">{d.especialidad} · {d.consultorio}</p>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold">{d.etapa}</span>
                  <Link
                    to="/saas-bandeja"
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-primary hover:underline"
                  >
                    Abrir chat
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="surface overflow-x-auto">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Users className="h-4 w-4 text-amber-600" />
          <h2 className="text-[14px] font-semibold">Directorio de Leads Médicos ({leads.length})</h2>
        </div>
        <table className="w-full min-w-[740px] text-left">
          <thead>
            <tr className="border-b border-border bg-secondary/40 text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
              <th className="px-4 py-2.5">Médico</th>
              <th className="px-4 py-2.5">Especialidad / Ciudad</th>
              <th className="px-4 py-2.5">Origen</th>
              <th className="px-4 py-2.5">Etapa</th>
              <th className="px-4 py-2.5 text-right">MRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {leads.map((l) => (
              <tr
                key={l.id}
                onClick={() => abrirFicha(l)}
                className="cursor-pointer transition-colors hover:bg-secondary/40"
              >
                <td className="px-4 py-3">
                  <p className="text-[13px] font-semibold text-foreground hover:text-primary">{l.nombre}</p>
                  <p className="text-[11px] text-muted-foreground">{l.consultorio} · {l.telefono}</p>
                </td>
                <td className="px-4 py-3 text-[12px]">{l.especialidad} · {l.ciudad}</td>
                <td className="px-4 py-3 text-[12px]">{l.origen}</td>
                <td className="px-4 py-3 text-[12px]">{l.etapa}</td>
                <td className="px-4 py-3 text-right font-semibold text-amber-700">${money(l.mrr_estimado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <NuevoLeadDialog open={nuevoOpen} onOpenChange={setNuevoOpen} onSaved={cargar} />

      <Dialog open={Boolean(editLead)} onOpenChange={(v) => !v && setEditLead(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Ficha del Lead Médico · {editLead?.nombre}</DialogTitle>
          </DialogHeader>
          <form onSubmit={guardarFicha} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre del médico">
                <TextInput value={formEdit.nombre || ""} onChange={setE("nombre")} required />
              </Field>
              <Field label="Especialidad">
                <Select value={formEdit.especialidad || ""} onChange={setE("especialidad")}>
                  <option value="">Seleccione…</option>
                  {ESPECIALIDADES_BASE.map((sp) => <option key={sp}>{sp}</option>)}
                </Select>
              </Field>
              <Field label="Consultorio / Clínica">
                <TextInput value={formEdit.consultorio || ""} onChange={setE("consultorio")} />
              </Field>
              <Field label="Ciudad">
                <TextInput value={formEdit.ciudad || ""} onChange={setE("ciudad")} />
              </Field>
              <Field label="Teléfono WhatsApp">
                <TextInput value={formEdit.telefono || ""} onChange={setE("telefono")} placeholder="+58 424-4583261" />
              </Field>
              <Field label="Correo electrónico">
                <TextInput type="email" value={formEdit.email || ""} onChange={setE("email")} />
              </Field>
              <Field label="Origen">
                <Select value={formEdit.origen || ""} onChange={setE("origen")}>
                  {ORIGENES_LEAD.map((o) => <option key={o}>{o}</option>)}
                </Select>
              </Field>
              <Field label="Embudo">
                <Select value={formEdit.embudo || ""} onChange={setE("embudo")}>
                  {EMBUDOS.map((em) => <option key={em.id} value={em.id}>{em.nombre}</option>)}
                </Select>
              </Field>
              <Field label="Etapa en Pipeline">
                <Select value={formEdit.etapa || ""} onChange={setE("etapa")}>
                  {COLUMNAS_PIPELINE.map((col) => <option key={col}>{col}</option>)}
                </Select>
              </Field>
              <Field label="MRR estimado ($/mes)">
                <TextInput type="number" value={formEdit.mrr_estimado || ""} onChange={setE("mrr_estimado")} />
              </Field>
              <Field label="Fecha Demo / R1">
                <TextInput type="date" value={formEdit.fecha_demo || ""} onChange={setE("fecha_demo")} />
              </Field>
              <Field label="Hora Demo">
                <TextInput type="time" value={formEdit.hora_demo || ""} onChange={setE("hora_demo")} />
              </Field>
              <Field label="Responsable comercial">
                <TextInput value={formEdit.responsable || ""} onChange={setE("responsable")} />
              </Field>
              <Field label="# Consultorios / Pacientes mes">
                <div className="grid grid-cols-2 gap-2">
                  <TextInput type="number" value={formEdit.consultorios_num || ""} onChange={setE("consultorios_num")} placeholder="Cons." />
                  <TextInput type="number" value={formEdit.volumen_pacientes || ""} onChange={setE("volumen_pacientes")} placeholder="Pac." />
                </div>
              </Field>
            </div>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Link
                to="/saas-bandeja"
                className="inline-flex items-center rounded-lg border border-border px-3 py-2 text-[12px] font-semibold hover:bg-secondary"
              >
                Ir a Bandeja Comercial
              </Link>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEditLead(null)}>Cancelar</Button>
                <Button type="submit" disabled={guardando}>
                  {guardando ? "Guardando…" : "Guardar ficha"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
