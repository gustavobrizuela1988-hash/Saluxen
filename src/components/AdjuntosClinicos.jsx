import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import {
  Download,
  ExternalLink,
  FileAudio,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Image as ImageIcon,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const ACCEPT_EXT =
  ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.mp4,.webm";
const MAX_BYTES = 4 * 1024 * 1024; // 4 MB para compatibilidad con serverless Vercel

function detectarTipo(nombre = "", mime = "") {
  const n = nombre.toLowerCase();
  const m = mime.toLowerCase();
  if (m.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/.test(n)) return "imagen";
  if (m.startsWith("audio/") || /\.(mp3|wav|m4a|ogg)$/.test(n)) return "audio";
  if (m.startsWith("video/") || /\.(mp4|webm|mov)$/.test(n)) return "video";
  if (m.includes("spreadsheet") || m.includes("excel") || /\.(xls|xlsx|csv)$/.test(n)) return "excel";
  if (m.includes("word") || /\.(doc|docx)$/.test(n)) return "word";
  if (m.includes("pdf") || /\.pdf$/.test(n)) return "pdf";
  return "documento";
}

function IconoTipo({ tipo }) {
  if (tipo === "imagen") return <ImageIcon className="w-4 h-4 text-sky-600" />;
  if (tipo === "audio") return <FileAudio className="w-4 h-4 text-violet-600" />;
  if (tipo === "video") return <FileVideo className="w-4 h-4 text-rose-600" />;
  if (tipo === "excel") return <FileSpreadsheet className="w-4 h-4 text-emerald-600" />;
  return <FileText className="w-4 h-4 text-amber-600" />;
}

export default function AdjuntosClinicos({
  soloImagen = false,
  pacienteId,
  pacienteNombre = "",
  ordenId = "",
  idConsulta = "",
  compact = false,
  titulo = "Resultados y Estudios Adjuntos",
  onUploaded,
}) {
  const [adjuntos, setAdjuntos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [categoria, setCategoria] = useState(soloImagen ? "Radiografía / Imagenología" : "Laboratorio / Paraclínico");
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  const cargar = async () => {
    setCargando(true);
    try {
      const filtro = ordenId
        ? { orden_id: ordenId }
        : pacienteId
          ? { paciente_id: pacienteId }
          : {};
      const res = await base44.entities.AdjuntoClinico.filter(filtro, "-fecha_subida", 100);
      setAdjuntos(Array.isArray(res) ? res : []);
    } catch {
      setAdjuntos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (pacienteId || ordenId) cargar();
  }, [pacienteId, ordenId]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.size > MAX_BYTES) {
      setError("El archivo supera los 4 MB permitidos. Comprime el video/PDF o sube un archivo más ligero.");
      return;
    }
    setSubiendo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const tipo = detectarTipo(file.name, file.type);
      const creado = await base44.entities.AdjuntoClinico.create(
        await conCentro({
          paciente_id: pacienteId || "",
          paciente_nombre: pacienteNombre || "",
          orden_id: ordenId || "",
          id_consulta: idConsulta || "",
          nombre_archivo: file.name,
          mime_type: file.type || "",
          tipo,
          categoria,
          nota: nota.trim(),
          tamano_kb: Math.max(1, Math.round(file.size / 1024)),
          file_url,
          fecha_subida: new Date().toISOString(),
        })
      );
      setNota("");
      setAdjuntos((prev) => [creado, ...prev]);
      if (onUploaded) onUploaded(creado);
    } catch (err) {
      setError(err?.message || "No se pudo subir el archivo.");
    } finally {
      setSubiendo(false);
    }
  };

  const eliminar = async (id) => {
    if (!window.confirm("¿Eliminar este estudio adjunto de la historia clínica?")) return;
    await base44.entities.AdjuntoClinico.delete(id);
    setAdjuntos((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className={compact ? "space-y-2.5" : "surface p-5 space-y-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-teal-600" />
          <div>
            <h3 className={compact ? "text-xs font-semibold text-slate-800" : "text-sm font-semibold text-slate-900"}>
              {titulo}
            </h3>
            <p className="text-[11px] text-slate-500">
              PDF, Word, Excel, Imágenes (JPG/PNG), Audio (MP3) y Video (MP4) · máx. 4 MB
            </p>
          </div>
        </div>
        <Badge variant="outline" className="text-[11px]">
          {adjuntos.length} archivo{adjuntos.length === 1 ? "" : "s"}
        </Badge>
      </div>

      {/* Subida */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        {!soloImagen && (
        <select
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          className="sm:col-span-4 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
        >
          <option>Laboratorio / Paraclínico</option>
          <option>Radiografía / Imagenología</option>
          <option>Ecosonograma</option>
          <option>Electrocardiograma</option>
          <option>Auscultación / Audio clínico</option>
          <option>Video de procedimiento</option>
          <option>Informe externo / Otro</option>
        </select>
        )}
        <Input
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Observación o resultado breve (opcional)"
          className="sm:col-span-5 h-8 text-xs bg-white"
        />
        <label className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer transition">
          <Upload className="w-3.5 h-3.5" />
          {subiendo ? "Subiendo…" : "Subir resultado"}
          <input type="file" accept={ACCEPT_EXT} onChange={handleFile} disabled={subiendo} className="hidden" />
        </label>
      </div>

      {error && <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">{error}</p>}

      {cargando ? (
        <p className="text-xs text-slate-400">Cargando adjuntos…</p>
      ) : adjuntos.length === 0 ? (
        <p className="text-xs text-slate-400 italic">
          Aún no hay resultados cargados{ordenId ? " para esta orden" : " en la historia clínica"}.
        </p>
      ) : (
        <div className="space-y-2">
          {adjuntos.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <IconoTipo tipo={a.tipo} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">{a.nombre_archivo}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.categoria} · {a.tamano_kb || 1} KB
                      {a.id_consulta ? ` · Orden ${a.id_consulta}` : ""}
                      {a.fecha_subida ? ` · ${new Date(a.fecha_subida).toLocaleDateString("es-VE")}` : ""}
                    </p>
                    {a.nota && <p className="text-[11px] text-slate-600 mt-0.5">{a.nota}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {(a.tipo === "imagen" || a.tipo === "pdf") && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px]"
                      onClick={() => setPreview(a)}
                    >
                      <ExternalLink className="w-3 h-3 mr-1" /> Ver
                    </Button>
                  )}
                  <a
                    href={a.file_url}
                    download={a.nombre_archivo}
                    className="inline-flex items-center h-7 px-2.5 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3 h-3 mr-1" /> Descargar
                  </a>
                  <button
                    type="button"
                    onClick={() => eliminar(a.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Eliminar adjunto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {a.tipo === "audio" && a.file_url && (
                <audio controls className="w-full h-8" src={a.file_url} />
              )}
              {a.tipo === "video" && a.file_url && (
                <video controls className="w-full max-h-56 rounded-lg bg-black" src={a.file_url} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal vista previa imagen o PDF */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <span className="text-sm font-semibold truncate">{preview.nombre_archivo}</span>
              <button type="button" onClick={() => setPreview(null)} className="p-1 text-slate-500 hover:text-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center bg-slate-100">
              {preview.tipo === "imagen" ? (
                <img src={preview.file_url} alt={preview.nombre_archivo} className="max-h-[75vh] object-contain rounded" />
              ) : (
                <iframe src={preview.file_url} title={preview.nombre_archivo} className="w-full h-[75vh] rounded border bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
