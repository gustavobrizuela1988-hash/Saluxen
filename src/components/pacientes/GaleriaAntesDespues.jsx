import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import { Camera, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Field, Select, TextInput } from "@/components/forms/FormField";

export default function GaleriaAntesDespues({ pacienteId, pacienteNombre = "" }) {
  const [fotos, setFotos] = useState([]);
  const [momento, setMomento] = useState("Antes");
  const [zona, setZona] = useState("Rostro");
  const [tratamiento, setTratamiento] = useState("");
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    if (!pacienteId) return;
    base44.entities.FotoEvolucion.filter({ paciente_id: pacienteId }, "-fecha", 60)
      .then((res) => setFotos(Array.isArray(res) ? res : []))
      .catch(() => setFotos([]));
  }, [pacienteId]);

  const subir = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Imagen mayor a 3 MB.");
      return;
    }
    setSubiendo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const reg = await base44.entities.FotoEvolucion.create(
        await conCentro({
          paciente_id: pacienteId,
          paciente_nombre: pacienteNombre,
          momento,
          zona: zona.trim() || "General",
          tratamiento: tratamiento.trim(),
          file_url,
          fecha: new Date().toISOString().slice(0, 10),
        })
      );
      setFotos((prev) => [reg, ...prev]);
      toast.success(`Foto "${momento}" agregada.`);
    } finally {
      setSubiendo(false);
    }
  };

  const eliminar = async (id) => {
    await base44.entities.FotoEvolucion.delete(id);
    setFotos((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="surface p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <Camera className="h-4 w-4 text-primary" /> Galería Antes / Después
          </h3>
          <p className="text-[11.5px] text-muted-foreground">Organizada por fecha, zona y tratamiento.</p>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold">{fotos.length} fotos</span>
      </div>

      <div className="grid gap-2 rounded-xl border border-border bg-secondary/25 p-3 sm:grid-cols-4 items-end">
        <Field label="Momento">
          <Select value={momento} onChange={(e) => setMomento(e.target.value)}>
            <option>Antes</option>
            <option>Durante</option>
            <option>Después</option>
          </Select>
        </Field>
        <Field label="Zona">
          <TextInput value={zona} onChange={(e) => setZona(e.target.value)} placeholder="Rostro / Abdomen" />
        </Field>
        <Field label="Tratamiento">
          <TextInput value={tratamiento} onChange={(e) => setTratamiento(e.target.value)} placeholder="Peeling / Drenaje" />
        </Field>
        <label className="inline-flex h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-[12px] font-semibold text-primary-foreground hover:opacity-90">
          <Upload className="h-3.5 w-3.5" /> {subiendo ? "Subiendo…" : "Subir foto"}
          <input type="file" accept="image/*" onChange={subir} disabled={subiendo} className="hidden" />
        </label>
      </div>

      {fotos.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">Sin fotografías de evolución aún.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {fotos.map((f) => (
            <div key={f.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <img src={f.file_url} alt={f.zona} className="h-36 w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-2.5 text-[11px]">
                <div>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${f.momento === "Después" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                    {f.momento}
                  </span>
                  <span className="ml-1.5 font-semibold">{f.zona}</span>
                  <p className="text-[10.5px] text-muted-foreground">{f.fecha} {f.tratamiento ? `· ${f.tratamiento}` : ""}</p>
                </div>
                <button type="button" onClick={() => eliminar(f.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
