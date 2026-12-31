import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import { money } from "@/lib/clinica";

const METODOS = ["Efectivo", "Pago móvil", "Zelle", "Binance", "Tarjeta", "Transferencia", "Otro"];
const COLOR = { Abono: "bg-violet-100 text-violet-800", Pagado: "bg-emerald-100 text-emerald-800", Pendiente: "bg-amber-100 text-amber-800", "Crédito": "bg-sky-100 text-sky-800" };

export default function CobroConsulta({ consulta, movimiento, onSaved }) {
  const [f, setF] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const estado = movimiento ? movimiento.estado_pago || "Pagado" : "Pendiente";

  const abonado = movimiento && estado !== "Pendiente" && estado !== "Crédito" ? Number(movimiento.monto_abonado ?? movimiento.monto) : Number(movimiento?.monto_abonado || 0);
  const abrir = (nuevoEstado) =>
    setF({
      estado_pago: nuevoEstado,
      monto: String(movimiento?.monto || consulta.precio_procedimiento || ""),
      metodo_pago: METODOS.includes(movimiento?.metodo_pago) ? movimiento.metodo_pago : "Efectivo",
      abono: "",
      referencia_pago: movimiento?.referencia_pago || "",
      telefono_pago: movimiento?.telefono_pago || "",
    });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const guardar = async () => {
    const monto = Number(f.monto);
    if (!(monto > 0)) return toast.error("Escribe el precio de la consulta (USD).");
    const pagado = f.estado_pago === "Pagado";
    if ((pagado || f.estado_pago === "Abono") && f.metodo_pago === "Pago móvil" && (!f.referencia_pago.trim() || !f.telefono_pago.trim()))
      return toast.error("En pago móvil indica referencia y teléfono.");
    const abono = f.estado_pago === "Abono" ? Number(f.abono) : 0;
    if (f.estado_pago === "Abono" && !(abono > 0 && abonado + abono <= monto))
      return toast.error("El abono debe ser mayor a cero y no superar lo pendiente.");
    setGuardando(true);
    try {
      const cobra = pagado || f.estado_pago === "Abono";
      const total = pagado ? monto : abonado + abono;
      const recibido = pagado ? Math.max(monto - abonado, 0) : abono;
      const datos = {
        estado_pago: f.estado_pago === "Abono" && total >= monto ? "Pagado" : f.estado_pago,
        monto_abonado: total,
        abonos: cobra && recibido > 0
          ? [...(movimiento?.abonos || []), { fecha: new Date().toISOString().slice(0, 10), monto: recibido, metodo: f.metodo_pago, referencia: f.referencia_pago.trim(), telefono: f.telefono_pago.trim() }]
          : movimiento?.abonos || [],
        monto,
        metodo_pago: cobra ? f.metodo_pago : "Pendiente",
        referencia_pago: cobra ? f.referencia_pago.trim() : "",
        telefono_pago: cobra ? f.telefono_pago.trim() : "",
      };
      if (movimiento) await base44.entities.Movimiento.update(movimiento.id, datos);
      else
        await base44.entities.Movimiento.create(
          await conCentro({
            ...datos,
            fecha: consulta.fecha_consulta,
            tipo: "Ingreso",
            categoria: "Consulta",
            concepto: `Consulta ${consulta.id_consulta} · ${consulta.paciente_nombre}`,
            paciente_nombre: consulta.paciente_nombre,
            medico_nombre: consulta.medico_nombre,
            referencia: consulta.id_consulta,
          })
        );
      setF(null);
      await onSaved?.();
      toast.success("Cobro guardado.");
    } catch (e) {
      toast.error(e?.message || "No se pudo guardar el cobro.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="flex items-center gap-2 px-4 pb-3 lg:w-52 lg:justify-end lg:pb-0">
      <button type="button" className="text-[12px] font-semibold" onClick={() => abrir(estado)}>
        {movimiento ? `$${money(movimiento.monto)}` : "Sin precio"}
      </button>
      <select
        aria-label="Estado de pago"
        className={`rounded-lg px-2 py-1 text-[11.5px] font-semibold ${COLOR[estado] || ""}`}
        value={estado}
        onChange={(e) => abrir(e.target.value)}
      >
        {Object.keys(COLOR).map((o) => <option key={o}>{o}</option>)}
      </select>

      {f && (
        <Dialog open onOpenChange={() => setF(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Cobro · {consulta.paciente_nombre}</DialogTitle>
            </DialogHeader>
            <Field label="Precio (USD)">
              <TextInput type="number" min="0" step="0.01" value={f.monto} onChange={set("monto")} />
            </Field>
            <Field label="Estado">
              <Select value={f.estado_pago} onChange={set("estado_pago")}>
                {Object.keys(COLOR).map((o) => <option key={o}>{o}</option>)}
              </Select>
            </Field>
            {f.estado_pago === "Abono" && (
              <Field label="Monto que abona ahora (USD)">
                <TextInput type="number" min="0" step="0.01" value={f.abono} onChange={set("abono")} />
              </Field>
            )}
            <p className="text-[12px]">Abonado: ${money(abonado)} · Pendiente: ${money(Math.max(Number(f.monto || 0) - abonado - Number(f.abono || 0), 0))}</p>
            {(f.estado_pago === "Pagado" || f.estado_pago === "Abono") && (
              <>
                <Field label="Forma de pago">
                  <Select value={f.metodo_pago} onChange={set("metodo_pago")}>
                    {METODOS.map((o) => <option key={o}>{o}</option>)}
                  </Select>
                </Field>
                <Field label="Número de referencia">
                  <TextInput value={f.referencia_pago} onChange={set("referencia_pago")} />
                </Field>
                <Field label="Teléfono del pago">
                  <TextInput value={f.telefono_pago} onChange={set("telefono_pago")} />
                </Field>
              </>
            )}
            <Button type="button" onClick={guardar} disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar cobro"}
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
