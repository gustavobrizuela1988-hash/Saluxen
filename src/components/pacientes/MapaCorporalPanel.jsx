import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import { Activity, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";

const VISTAS = [
  {
    id: "frontal",
    label: "Frontal",
    zonas: [
      { id: "rostro", label: "Rostro / Cuello", x: 50, y: 12 },
      { id: "hombro_der", label: "Hombro Der.", x: 30, y: 24 },
      { id: "hombro_izq", label: "Hombro Izq.", x: 70, y: 24 },
      { id: "pectoral", label: "Tórax / Pectoral", x: 50, y: 28 },
      { id: "abdomen", label: "Abdomen", x: 50, y: 42 },
      { id: "brazo_der", label: "Brazo Der.", x: 22, y: 38 },
      { id: "brazo_izq", label: "Brazo Izq.", x: 78, y: 38 },
      { id: "muslo_der", label: "Muslo Der.", x: 40, y: 62 },
      { id: "muslo_izq", label: "Muslo Izq.", x: 60, y: 62 },
      { id: "pierna_der", label: "Pierna / Pie Der.", x: 40, y: 82 },
      { id: "pierna_izq", label: "Pierna / Pie Izq.", x: 60, y: 82 },
    ],
  },
  {
    id: "posterior",
    label: "Posterior",
    zonas: [
      { id: "cervical", label: "Cervical / Nuca", x: 50, y: 14 },
      { id: "trapecio", label: "Trapecios / Escápulas", x: 50, y: 25 },
      { id: "dorsal", label: "Espalda Dorsal", x: 50, y: 35 },
      { id: "lumbar", label: "Zona Lumbar", x: 50, y: 45 },
      { id: "gluteo_der", label: "Glúteo / Cadera Der.", x: 41, y: 54 },
      { id: "gluteo_izq", label: "Glúteo / Cadera Izq.", x: 59, y: 54 },
      { id: "isquio_der", label: "Isquiotibial Der.", x: 41, y: 68 },
      { id: "isquio_izq", label: "Isquiotibial Izq.", x: 59, y: 68 },
      { id: "gemelo_der", label: "Gemelo Der.", x: 41, y: 83 },
      { id: "gemelo_izq", label: "Gemelo Izq.", x: 59, y: 83 },
    ],
  },
  {
    id: "lateral",
    label: "Lateral",
    zonas: [
      { id: "atm_cuello", label: "ATM / Lateral Cuello", x: 50, y: 15 },
      { id: "deltoides_lat", label: "Deltoides / Brazo", x: 48, y: 28 },
      { id: "flanco", label: "Flanco / Costado", x: 50, y: 42 },
      { id: "trocanter", label: "Cadera / Trocánter", x: 50, y: 55 },
      { id: "rodilla_lat", label: "Rodilla / Banda IT", x: 50, y: 70 },
      { id: "tobillo_lat", label: "Tobillo / Pie", x: 50, y: 86 },
    ],
  },
];

const HALLAZGOS = [
  "Tensión muscular",
  "Contractura / Punto gatillo",
  "Cicatriz",
  "Fibrosis post-op",
  "Edema / Retención",
  "Restricción de movilidad",
  "Zona prohibida (no tocar)",
];

const COLOR_HALLAZGO = {
  "Zona prohibida (no tocar)": "bg-rose-600 text-white border-rose-700",
  "Fibrosis post-op": "bg-orange-500 text-white border-orange-600",
  "Edema / Retención": "bg-sky-600 text-white border-sky-700",
  "Contractura / Punto gatillo": "bg-amber-500 text-white border-amber-600",
};

export default function MapaCorporalPanel({ pacienteId, pacienteNombre = "" }) {
  const [vista, setVista] = useState("frontal");
  const [marcas, setMarcas] = useState([]);
  const [zonaSel, setZonaSel] = useState(null);
  const [tipo, setTipo] = useState(HALLAZGOS[0]);
  const [dolor, setDolor] = useState("5");
  const [nota, setNota] = useState("");

  useEffect(() => {
    if (!pacienteId) return;
    base44.entities.MapaCorporal.filter({ paciente_id: pacienteId }, "-fecha", 100)
      .then((res) => setMarcas(Array.isArray(res) ? res : []))
      .catch(() => setMarcas([]));
  }, [pacienteId]);

  const vistaObj = VISTAS.find((v) => v.id === vista) || VISTAS[0];

  const agregarMarca = async (e) => {
    e.preventDefault();
    if (!zonaSel) {
      toast.error("Selecciona primero una zona en la silueta corporal.");
      return;
    }
    const nueva = await base44.entities.MapaCorporal.create(
      await conCentro({
        paciente_id: pacienteId,
        paciente_nombre: pacienteNombre,
        vista,
        zona_id: zonaSel.id,
        zona_label: zonaSel.label,
        x: zonaSel.x,
        y: zonaSel.y,
        hallazgo: tipo,
        dolor: Number(dolor || 0),
        nota: nota.trim(),
        fecha: new Date().toISOString(),
      })
    );
    setMarcas((prev) => [nueva, ...prev]);
    setNota("");
    toast.success(`Hallazgo registrado en ${zonaSel.label}.`);
  };

  const eliminar = async (id) => {
    await base44.entities.MapaCorporal.delete(id);
    setMarcas((prev) => prev.filter((m) => m.id !== id));
  };

  const marcasVista = marcas.filter((m) => m.vista === vista);

  return (
    <div className="surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <Activity className="h-4 w-4 text-primary" /> Mapa Corporal Interactivo
          </h3>
          <p className="text-[11.5px] text-muted-foreground">
            Marca tensión, contracturas, dolor (1–10), cicatrices, fibrosis, edemas, movilidad o zonas prohibidas.
          </p>
        </div>
        <div className="flex rounded-lg border border-border bg-secondary/40 p-0.5 text-[11.5px]">
          {VISTAS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => { setVista(v.id); setZonaSel(null); }}
              className={`rounded-md px-2.5 py-1 font-semibold ${vista === v.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        {/* Silueta interactiva */}
        <div className="relative mx-auto h-[340px] w-[220px] rounded-2xl border border-border bg-secondary/25 p-2">
          <svg viewBox="0 0 100 100" className="h-full w-full text-slate-300" fill="currentColor">
            <circle cx="50" cy="11" r="7" />
            <rect x="46" y="18" width="8" height="4" rx="2" />
            <path d="M32 22 C32 20 68 20 68 22 L76 46 L70 48 L64 30 L62 54 L66 92 L57 92 L52 60 L48 60 L43 92 L34 92 L38 54 L36 30 L30 48 L24 46 Z" />
          </svg>
          {vistaObj.zonas.map((z) => {
            const tieneMarca = marcasVista.find((m) => m.zona_id === z.id);
            const sel = zonaSel?.id === z.id;
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => setZonaSel(z)}
                title={z.label}
                style={{ left: `${z.x}%`, top: `${z.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 h-5 w-5 rounded-full border-2 text-[9px] font-bold shadow transition-transform hover:scale-125 ${
                  sel
                    ? "bg-primary text-white border-white ring-2 ring-primary"
                    : tieneMarca
                      ? COLOR_HALLAZGO[tieneMarca.hallazgo] || "bg-teal-600 text-white border-white"
                      : "bg-white/90 text-slate-700 border-slate-400"
                }`}
              >
                {tieneMarca ? tieneMarca.dolor || "•" : "+"}
              </button>
            );
          })}
        </div>

        {/* Formulario + Lista de marcas */}
        <div className="space-y-3">
          <form onSubmit={agregarMarca} className="grid gap-2.5 rounded-xl border border-border bg-secondary/25 p-3 sm:grid-cols-2">
            <div className="sm:col-span-2 text-[12px] font-semibold text-primary">
              {zonaSel ? `Zona seleccionada: ${zonaSel.label} (${vistaObj.label})` : "Toca un punto (+) en la silueta para marcar una zona"}
            </div>
            <Field label="Hallazgo / Estado">
              <Select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                {HALLAZGOS.map((h) => <option key={h}>{h}</option>)}
              </Select>
            </Field>
            <Field label="Nivel de dolor (0–10)">
              <TextInput type="number" min="0" max="10" value={dolor} onChange={(e) => setDolor(e.target.value)} />
            </Field>
            <Field label="Nota clínica" className="sm:col-span-2">
              <div className="flex gap-2">
                <TextInput value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej. Fibrosis moderada cuadrante inferior..." />
                <Button type="submit" className="shrink-0">
                  <Plus className="h-3.5 w-3.5" /> Marcar
                </Button>
              </div>
            </Field>
          </form>

          <div className="max-h-[210px] space-y-1.5 overflow-y-auto">
            {marcas.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">Sin hallazgos registrados en el mapa corporal.</p>
            ) : (
              marcas.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[11.5px]">
                  <div>
                    <span className="font-semibold">{m.zona_label}</span>
                    <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium">{m.vista}</span>
                    <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${m.hallazgo?.includes("prohibida") ? "bg-rose-100 text-rose-700" : "bg-primary/10 text-primary"}`}>
                      {m.hallazgo} · Dolor {m.dolor}/10
                    </span>
                    {m.nota && <p className="mt-0.5 text-[11px] text-muted-foreground">{m.nota}</p>}
                  </div>
                  <button type="button" onClick={() => eliminar(m.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
