import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { CheckCircle2, FileSignature, Link2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";

const PLANTILLAS_BASE = [
  {
    titulo: "Consentimiento para Masoterapia Clínica y Drenaje",
    tecnica: "Masoterapia / Drenaje",
    contenido:
      "Declaro haber informado mis antecedentes médicos, alergias, cirugías recientes y zonas con dolor o sensibilidad. Autorizo al profesional a realizar la técnica terapéutica acordada siguiendo los protocolos de seguridad.",
  },
  {
    titulo: "Consentimiento para Aparatología Estética (Láser / Radiofrecuencia / Criolipólisis)",
    tecnica: "Aparatología",
    contenido:
      "Confirmo no presentar marcapasos, implantes metálicos en la zona, embarazo ni uso reciente de isotretinoína o fármacos fotosensibilizantes. Comprendo los cuidados previos y posteriores indicados.",
  },
  {
    titulo: "Consentimiento Médico MedSpa (Inyectables / PRP / Mesoterapia)",
    tecnica: "MedSpa Médico",
    contenido:
      "Autorizo al médico especialista certificado a aplicar el procedimiento inyectable indicado tras evaluación clínica previa, conociendo beneficios, posibles hematomas transitorios y cuidados posteriores.",
  },
];

export default function ConsentimientosPanel({ pacienteId, pacienteNombre = "", pacienteCedula = "" }) {
  const [plantillas, setPlantillas] = useState([]);
  const [firmados, setFirmados] = useState([]);
  const [tplSel, setTplSel] = useState("");
  const [nuevaOpen, setNuevaOpen] = useState(false);
  const [nuevaTpl, setNuevaTpl] = useState({ titulo: "", tecnica: "", contenido: "" });
  const [firmandoOpen, setFirmandoOpen] = useState(false);
  const canvasRef = useRef(null);
  const [dibujando, setDibujando] = useState(false);

  const cargar = async () => {
    const f = await filtroCentro();
    const [pPage, fRes] = await Promise.all([
      base44.entities.ConsentimientoPlantilla.filter(f, { limit: 100 }),
      base44.entities.ConsentimientoFirmado.filter({ paciente_id: pacienteId }, "-fecha_firma", 100),
    ]);
    let listTpl = pPage?.items || [];
    if (listTpl.length === 0) {
      listTpl = await Promise.all(
        PLANTILLAS_BASE.map((t) => base44.entities.ConsentimientoPlantilla.create({ ...f, ...t, activa: true }))
      );
    }
    setPlantillas(listTpl);
    if (!tplSel && listTpl[0]) setTplSel(listTpl[0].id);
    setFirmados(Array.isArray(fRes) ? fRes : []);
  };

  useEffect(() => {
    if (pacienteId) cargar();
  }, [pacienteId]);

  const crearPlantilla = async (e) => {
    e.preventDefault();
    if (!nuevaTpl.titulo.trim() || !nuevaTpl.contenido.trim()) return;
    const creada = await base44.entities.ConsentimientoPlantilla.create(
      await conCentro({ ...nuevaTpl, activa: true })
    );
    setPlantillas((prev) => [creada, ...prev]);
    setTplSel(creada.id);
    setNuevaTpl({ titulo: "", tecnica: "", contenido: "" });
    setNuevaOpen(false);
    toast.success("Plantilla de consentimiento guardada.");
  };

  const iniciarTrazo = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const pt = e.touches ? e.touches[0] : e;
    ctx.beginPath();
    ctx.moveTo(pt.clientX - rect.left, pt.clientY - rect.top);
    setDibujando(true);
  };

  const moverTrazo = (e) => {
    if (!dibujando) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const pt = e.touches ? e.touches[0] : e;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.lineTo(pt.clientX - rect.left, pt.clientY - rect.top);
    ctx.stroke();
  };

  const terminarTrazo = () => setDibujando(false);

  const limpiarCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  };

  const guardarFirmaEnPantalla = async () => {
    const tpl = plantillas.find((p) => p.id === tplSel);
    if (!tpl) return;
    const firmaUrl = canvasRef.current?.toDataURL("image/png") || "";
    const reg = await base44.entities.ConsentimientoFirmado.create(
      await conCentro({
        paciente_id: pacienteId,
        paciente_nombre: pacienteNombre,
        paciente_cedula: pacienteCedula,
        plantilla_id: tpl.id,
        titulo: tpl.titulo,
        tecnica: tpl.tecnica,
        contenido_snapshot: tpl.contenido,
        firma_url: firmaUrl,
        estado: "Firmado",
        fecha_firma: new Date().toISOString(),
      })
    );
    setFirmados((prev) => [reg, ...prev]);
    setFirmandoOpen(false);
    toast.success("Consentimiento firmado y archivado.");
  };

  const generarEnlacePublico = async () => {
    const tpl = plantillas.find((p) => p.id === tplSel);
    if (!tpl) return;
    const reg = await base44.entities.ConsentimientoFirmado.create(
      await conCentro({
        paciente_id: pacienteId,
        paciente_nombre: pacienteNombre,
        paciente_cedula: pacienteCedula,
        plantilla_id: tpl.id,
        titulo: tpl.titulo,
        tecnica: tpl.tecnica,
        contenido_snapshot: tpl.contenido,
        estado: "Pendiente",
        fecha_envio: new Date().toISOString(),
      })
    );
    setFirmados((prev) => [reg, ...prev]);
    const origin = typeof window !== "undefined" ? window.location.origin : "https://saluxen-crm.vercel.app";
    const url = `${origin}/consentimiento/${reg.id}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    toast.success("Enlace de firma copiado al portapapeles: " + url);
  };

  const eliminar = async (id) => {
    await base44.entities.ConsentimientoFirmado.delete(id);
    setFirmados((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="surface p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <FileSignature className="h-4 w-4 text-primary" /> Consentimientos Digitales por Técnica
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            Fírmalos en pantalla o envía un enlace al paciente. Guardar un snapshot protege documentos ya firmados.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setNuevaOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Nueva plantilla
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/25 p-3">
        <Select className="min-w-[220px] flex-1" value={tplSel} onChange={(e) => setTplSel(e.target.value)}>
          {plantillas.map((p) => (
            <option key={p.id} value={p.id}>{p.titulo}</option>
          ))}
        </Select>
        <Button type="button" onClick={() => setFirmandoOpen(true)}>
          <FileSignature className="h-3.5 w-3.5" /> Firmar en pantalla
        </Button>
        <Button type="button" variant="outline" onClick={generarEnlacePublico}>
          <Link2 className="h-3.5 w-3.5" /> Copiar enlace de firma
        </Button>
      </div>

      {firmados.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">Sin consentimientos emitidos para este paciente.</p>
      ) : (
        <div className="space-y-2">
          {firmados.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[12px]">
              <div className="min-w-0 flex-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className={`h-3.5 w-3.5 ${f.estado === "Firmado" ? "text-emerald-600" : "text-amber-500"}`} />
                  {f.titulo}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Estado: <strong>{f.estado}</strong> · {f.fecha_firma ? new Date(f.fecha_firma).toLocaleString("es-VE") : "Pendiente de firma"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {f.firma_url && <img src={f.firma_url} alt="Firma" className="h-8 rounded border bg-white px-1" />}
                <button type="button" onClick={() => eliminar(f.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Firma en pantalla */}
      <Dialog open={firmandoOpen} onOpenChange={setFirmandoOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Firma digital en pantalla</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-lg bg-secondary/40 p-3 text-[12px] leading-relaxed">
              {plantillas.find((p) => p.id === tplSel)?.contenido}
            </p>
            <div>
              <p className="field-label mb-1">Firma del paciente ({pacienteNombre})</p>
              <canvas
                ref={canvasRef}
                width={440}
                height={150}
                onMouseDown={iniciarTrazo}
                onMouseMove={moverTrazo}
                onMouseUp={terminarTrazo}
                onMouseLeave={terminarTrazo}
                onTouchStart={iniciarTrazo}
                onTouchMove={moverTrazo}
                onTouchEnd={terminarTrazo}
                className="w-full touch-none rounded-xl border border-dashed border-slate-400 bg-white cursor-crosshair"
              />
            </div>
            <div className="flex justify-between">
              <Button type="button" variant="outline" onClick={limpiarCanvas}>Limpiar firma</Button>
              <Button type="button" onClick={guardarFirmaEnPantalla}>Guardar consentimiento</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Nueva Plantilla */}
      <Dialog open={nuevaOpen} onOpenChange={setNuevaOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nueva plantilla de consentimiento</DialogTitle>
          </DialogHeader>
          <form onSubmit={crearPlantilla} className="space-y-3">
            <Field label="Título">
              <TextInput value={nuevaTpl.titulo} onChange={(e) => setNuevaTpl((t) => ({ ...t, titulo: e.target.value }))} required />
            </Field>
            <Field label="Técnica / Área">
              <TextInput value={nuevaTpl.tecnica} onChange={(e) => setNuevaTpl((t) => ({ ...t, tecnica: e.target.value }))} placeholder="Peeling / Láser / Masoterapia" />
            </Field>
            <Field label="Texto legal del consentimiento">
              <TextArea rows={4} value={nuevaTpl.contenido} onChange={(e) => setNuevaTpl((t) => ({ ...t, contenido: e.target.value }))} required />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setNuevaOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar plantilla</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
