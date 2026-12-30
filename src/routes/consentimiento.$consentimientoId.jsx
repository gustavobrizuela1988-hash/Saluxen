import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, FileSignature } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/forms/FormField";

export const Route = createFileRoute("/consentimiento/$consentimientoId")({
  ssr: false,
  component: FirmaPublicaConsentimiento,
});

function FirmaPublicaConsentimiento() {
  const { consentimientoId } = Route.useParams();
  const [doc, setDoc] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [dibujando, setDibujando] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    base44.entities.ConsentimientoFirmado.get(consentimientoId)
      .then(setDoc)
      .catch(() => setDoc(null))
      .finally(() => setCargando(false));
  }, [consentimientoId]);

  const iniciar = (e) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    const r = c.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    ctx.beginPath();
    ctx.moveTo(p.clientX - r.left, p.clientY - r.top);
    setDibujando(true);
  };

  const mover = (e) => {
    if (!dibujando) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    const r = c.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.lineTo(p.clientX - r.left, p.clientY - r.top);
    ctx.stroke();
  };

  const firmar = async () => {
    if (!doc) return;
    const firmaUrl = canvasRef.current?.toDataURL("image/png") || "";
    const upd = await base44.entities.ConsentimientoFirmado.update(doc.id, {
      firma_url: firmaUrl,
      estado: "Firmado",
      fecha_firma: new Date().toISOString(),
    });
    setDoc({ ...doc, ...(upd || {}), firma_url: firmaUrl, estado: "Firmado" });
    toast.success("¡Consentimiento firmado correctamente!");
  };

  if (cargando) return <div className="p-10 text-center text-sm">Cargando consentimiento…</div>;
  if (!doc) return <div className="p-10 text-center text-sm">Documento no encontrado.</div>;

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="surface mx-auto max-w-xl space-y-4 p-6">
        <div className="flex items-center gap-2 text-primary">
          <FileSignature className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Saluxen · Consentimiento Digital</span>
        </div>
        <h1 className="text-xl font-bold">{doc.titulo}</h1>
        <p className="text-xs text-muted-foreground">
          Paciente: <strong>{doc.paciente_nombre}</strong> · Cédula: <strong>{doc.paciente_cedula}</strong>
        </p>
        <div className="rounded-xl bg-secondary/40 p-4 text-sm leading-relaxed">{doc.contenido_snapshot}</div>

        {doc.estado === "Firmado" ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="text-sm font-semibold text-emerald-800">Consentimiento firmado</p>
            {doc.firma_url && <img src={doc.firma_url} alt="Firma" className="mx-auto h-20 rounded border bg-white p-1" />}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-semibold">Firme dentro del recuadro:</p>
            <canvas
              ref={canvasRef}
              width={480}
              height={170}
              onMouseDown={iniciar}
              onMouseMove={mover}
              onMouseUp={() => setDibujando(false)}
              onTouchStart={iniciar}
              onTouchMove={mover}
              onTouchEnd={() => setDibujando(false)}
              className="w-full touch-none rounded-xl border border-dashed border-slate-400 bg-white"
            />
            <div className="flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => canvasRef.current?.getContext("2d").clearRect(0, 0, 480, 170)}
              >
                Limpiar
              </Button>
              <Button type="button" onClick={firmar}>Confirmar y firmar</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
