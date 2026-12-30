import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtFecha, money } from "@/lib/clinica";

export default function DetalleMovimiento({ movimiento: m, open = true, onClose, onOpenChange }) {
  if (!m) return null;
  const cerrar = () => {
    onClose?.();
    onOpenChange?.(false);
  };
  const filas = [
    ["Tipo", m.tipo],
    ["Fecha", fmtFecha(m.fecha)],
    ["Concepto", m.concepto],
    ["Categoría", m.categoria],
    ["Área", m.area],
    ["Cantidad", m.cantidad],
    ["Estado de pago", m.estado_pago],
    ["Monto (USD)", `$${money(m.monto)}`],
    ["Monto en Bs", (m.monto_bs || m.moneda === "Bs") && `Bs ${money(m.monto_bs)}`],
    ["Tasa usada", m.tasa_cambio || (m.moneda === "Bs" && m.tasa)],
    ["Método de pago", m.metodo_pago || "Efectivo"],
    ["Referencia", m.referencia_pago || m.lote || m.referencia],
    ["Cliente / Proveedor", m.paciente_nombre],
    ["Especialista", m.medico_nombre],
    ["Registrado por", m.usuario_nombre],
  ].filter(([, v]) => v);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) cerrar(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalle del pago</DialogTitle>
        </DialogHeader>
        <dl className="divide-y divide-border">
          {filas.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2 text-[13px]">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={cerrar}
            className="rounded-lg border border-border bg-secondary px-4 py-1.5 text-[12px] font-semibold hover:bg-secondary/80"
          >
            Cerrar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
