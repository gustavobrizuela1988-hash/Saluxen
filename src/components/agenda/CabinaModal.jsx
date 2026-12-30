import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";
import { money } from "@/lib/clinica";

const ADDONS_BASE = [
  { id: "piedras_15", nombre: "+15 min Piedras calientes", min: 15, precio: 15 },
  { id: "aromaterapia", nombre: "Aromaterapia premium", min: 0, precio: 10 },
  { id: "mascarilla_oro", nombre: "Mascarilla hidroplástica / colágeno", min: 10, precio: 18 },
  { id: "luz_roja", nombre: "+15 min Terapia luz roja", min: 15, precio: 20 },
];

export async function finalizarCitaConDescuento(cita, extra = {}) {
  if (!cita?.id) return;
  const yaDescontado = Boolean(cita.descuento_aplicado);
  await base44.entities.Cita.update(cita.id, {
    ...extra,
    estado_cita: "Finalizada",
    descuento_aplicado: true,
    fecha_finalizacion: new Date().toISOString(),
  });

  // Idempotencia: paquetes e inventario se descuentan UNA SOLA VEZ al finalizar
  if (yaDescontado) return;

  if (cita.paquete_cliente_id) {
    try {
      const paq = await base44.entities.PaqueteCliente.get(cita.paquete_cliente_id);
      if (paq && Number(paq.sesiones_restantes || 0) > 0) {
        const consumidas = Number(paq.sesiones_consumidas || 0) + 1;
        const restantes = Math.max(0, Number(paq.sesiones_totales || 0) - consumidas);
        await base44.entities.PaqueteCliente.update(paq.id, {
          sesiones_consumidas: consumidas,
          sesiones_restantes: restantes,
          estado: restantes === 0 ? "Completado" : "Activo",
        });
      }
    } catch {
      // Silencioso
    }
  }

  // Descuento automático de insumos en Inventario / Materiales si coinciden por nombre
  const insumosTexto = String(extra.insumos_usados || cita.servicio_insumos || "").trim();
  if (insumosTexto) {
    try {
      const f = await filtroCentro();
      const invPage = await base44.entities.InventarioItem.filter(f, { limit: 200 });
      const itemsInv = invPage?.items || [];
      const tokens = insumosTexto.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      for (const item of itemsInv) {
        const nom = String(item.nombre || "").toLowerCase();
        if (tokens.some((t) => nom.includes(t) || t.includes(nom)) && Number(item.stock || 0) > 0) {
          await base44.entities.InventarioItem.update(item.id, { stock: Math.max(0, Number(item.stock) - 1) });
        }
      }
    } catch {
      // Silencioso
    }
  }

  // Acumular horas de uso en equipo/cabina para alertas de mantenimiento
  for (const rId of [cita.cabina_id, cita.equipo_id, cita.zona_humeda_id].filter(Boolean)) {
    try {
      const rec = await base44.entities.RecursoClinico.get(rId);
      if (rec) {
        const horasAdd = Number(cita.duracion_total_min || 45) / 60;
        await base44.entities.RecursoClinico.update(rec.id, {
          horas_uso: Number((Number(rec.horas_uso || 0) + horasAdd).toFixed(2)),
        });
      }
    } catch {
      // Silencioso
    }
  }
}

export default function CabinaModal({ open, onOpenChange, cita, onSaved }) {
  const [form, setForm] = useState({
    zona_trabajada: "",
    intensidad: "Media",
    parametros: "",
    insumos_usados: "",
    reacciones: "Sin reacciones adversas",
    recomendaciones: "",
    propina: "0",
    dias_mantenimiento: "21",
  });
  const [addons, setAddons] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open || !cita) return;
    setForm({
      zona_trabajada: cita.zona_trabajada || "",
      intensidad: cita.intensidad || "Media",
      parametros: cita.parametros || "",
      insumos_usados: cita.insumos_usados || cita.servicio_insumos || "",
      reacciones: cita.reacciones || "Sin reacciones adversas",
      recomendaciones: cita.recomendaciones || "",
      propina: String(cita.propina || 0),
      dias_mantenimiento: "21",
    });
    setAddons(Array.isArray(cita.addons) ? cita.addons : []);
  }, [open, cita]);

  if (!cita) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const toggleAddon = (a) => {
    setAddons((prev) =>
      prev.some((x) => x.id === a.id) ? prev.filter((x) => x.id !== a.id) : [...prev, a]
    );
  };

  const totalAddons = addons.reduce((s, a) => s + Number(a.precio || 0), 0);
  const totalMinAddons = addons.reduce((s, a) => s + Number(a.min || 0), 0);
  const totalCobro = Number(cita.servicio_precio || 0) + totalAddons;

  const guardarYFinalizar = async (finalizar = false) => {
    setGuardando(true);
    try {
      const payload = {
        ...form,
        addons,
        propina: Number(form.propina || 0),
        total_cobro: totalCobro,
        duracion_total_min: Number(cita.duracion_total_min || 45) + totalMinAddons,
      };
      if (finalizar) {
        await finalizarCitaConDescuento(cita, payload);
        if (totalCobro > 0 && !cita.descuento_aplicado) {
          await base44.entities.Movimiento.create(
            await conCentro({
              fecha: cita.fecha_cita,
              tipo: "Ingreso",
              categoria: "Servicio / Cabina",
              concepto: `${cita.servicio_nombre || cita.especialidad} · ${cita.paciente_nombre}${addons.length ? ` (+${addons.length} add-on)` : ""}`,
              monto: totalCobro,
              paciente_nombre: cita.paciente_nombre,
              medico_nombre: cita.medico_nombre,
            })
          );
        }
        toast.success("Sesión en cabina finalizada. Paquete e insumos actualizados.");
      } else {
        await base44.entities.Cita.update(cita.id, { ...payload, estado_cita: "En cabina" });
        toast.success("Registro en cabina guardado.");
      }
      onSaved?.();
      onOpenChange(false);
    } finally {
      setGuardando(false);
    }
  };

  const agendarMantenimiento = async () => {
    const dias = Math.max(1, Number(form.dias_mantenimiento || 21));
    const d = new Date();
    d.setDate(d.getDate() + dias);
    const fechaMant = d.toISOString().slice(0, 10);
    await base44.entities.Cita.create(
      await conCentro({
        paciente_id: cita.paciente_id,
        paciente_nombre: cita.paciente_nombre,
        paciente_telefono: cita.paciente_telefono || "",
        medico_id: cita.medico_id,
        medico_nombre: cita.medico_nombre,
        especialidad: cita.especialidad,
        servicio_id: cita.servicio_id || "",
        servicio_nombre: cita.servicio_nombre || "Mantenimiento",
        cabina_id: cita.cabina_id || "",
        cabina_nombre: cita.cabina_nombre || "",
        fecha_cita: fechaMant,
        hora_cita: cita.hora_cita || "09:00",
        duracion_total_min: cita.duracion_total_min || 45,
        tipo_atencion: "Mantenimiento",
        estado_cita: "Pendiente de confirmación",
        notas: `Mantenimiento programado a ${dias} días.`,
      })
    );
    toast.success(`Cita de mantenimiento agendada para el ${fechaMant}.`);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Registro en Cabina · {cita.paciente_nombre}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-xl bg-secondary/40 p-3 text-[12px]">
            <p className="font-semibold">{cita.servicio_nombre || cita.especialidad} · {cita.cabina_nombre || "Sin cabina"}</p>
            <p className="text-[11px] text-muted-foreground">
              Profesional: {cita.medico_nombre} {cita.paquete_sesion_texto ? `· ${cita.paquete_sesion_texto}` : ""}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Zona trabajada">
              <TextInput value={form.zona_trabajada} onChange={set("zona_trabajada")} placeholder="Facial / Espalda / Abdomen" />
            </Field>
            <Field label="Intensidad / Presión">
              <Select value={form.intensidad} onChange={set("intensidad")}>
                <option>Suave</option>
                <option>Media</option>
                <option>Firme</option>
                <option>Profunda</option>
              </Select>
            </Field>
            <Field label="Parámetros (potencia, temp., ácido, min)" className="sm:col-span-2">
              <TextInput value={form.parametros} onChange={set("parametros")} placeholder="Ej. RF 42°C · 25 min · Potencia 60%" />
            </Field>
            <Field label="Insumos utilizados (descuento en inventario)" className="sm:col-span-2">
              <TextInput value={form.insumos_usados} onChange={set("insumos_usados")} />
            </Field>
            <Field label="Reacciones observadas">
              <TextInput value={form.reacciones} onChange={set("reacciones")} />
            </Field>
            <Field label="Propina ($ aparte)">
              <TextInput type="number" step="0.01" min="0" value={form.propina} onChange={set("propina")} />
            </Field>
          </div>

          <div className="rounded-xl border border-border bg-secondary/20 p-3 space-y-2">
            <p className="field-label">Add-ons en cabina (actualizan tiempo y cobro)</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {ADDONS_BASE.map((a) => {
                const activo = addons.some((x) => x.id === a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAddon(a)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-[11.5px] font-medium ${
                      activo ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
                    }`}
                  >
                    <span><Plus className="inline h-3 w-3 mr-1" />{a.nombre}</span>
                    <span className="font-bold">+${a.precio}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-right text-[12px] font-semibold text-primary">
              Total servicio + add-ons: ${money(totalCobro)}
            </p>
          </div>

          <Field label="Recomendaciones post-sesión">
            <TextArea rows={2} value={form.recomendaciones} onChange={set("recomendaciones")} placeholder="Hidratación, protector solar, evitar sol 48h…" />
          </Field>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/25 p-2.5">
            <span className="text-[11.5px] font-medium">Agendar mantenimiento en</span>
            <TextInput type="number" min="1" className="w-16 h-8 text-center" value={form.dias_mantenimiento} onChange={set("dias_mantenimiento")} />
            <span className="text-[11.5px]">días</span>
            <Button type="button" variant="outline" onClick={agendarMantenimiento} className="ml-auto h-8 text-[11.5px]">
              <CalendarPlus className="h-3.5 w-3.5" /> Agendar mantenimiento
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 pt-2">
            <Button type="button" variant="outline" disabled={guardando} onClick={() => guardarYFinalizar(false)}>
              Guardar en cabina
            </Button>
            <Button type="button" disabled={guardando} onClick={() => guardarYFinalizar(true)}>
              <CheckCircle2 className="h-4 w-4" /> Finalizar y descontar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
