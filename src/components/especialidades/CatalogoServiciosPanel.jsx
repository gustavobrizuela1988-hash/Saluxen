import { esAreaSpa, esCentroSpa } from "@/lib/areas";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Clock, Pencil, Plus, Sparkles, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { centroIdActual, conCentro, filtroCentro } from "@/lib/centroActual";
import { sembrarCatalogoInicialCentro } from "@/lib/especialidades";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { money } from "@/lib/clinica";

const VACIO = {
  especialidad: "",
  categoria: "",
  nombre: "",
  prep_min: "5",
  duracion_min: "45",
  limpieza_min: "10",
  precio: "40",
  recurso_tipo: "Cabina",
  insumos: "",
  requiere_medico: false,
  activo: true,
};

export default function CatalogoServiciosPanel({ especialidades = [], onSeeded }) {
  const [servicios, setServicios] = useState([]);
  const [filtroEsp, setFiltroEsp] = useState("");
  const [cargando, setCargando] = useState(true);
  const [open, setOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(VACIO);
  const [sembrando, setSembrando] = useState(false);
  const [esSpa, setEsSpa] = useState(false);

  const cargar = async () => {
    setCargando(true);
    try {
      const f = await filtroCentro();
      const page = await base44.entities.ServicioClinico.filter(f, { sort: "orden", limit: 300 });
      const id = await centroIdActual();
      const c = id ? await base44.entities.Centro.get(id).catch(() => null) : null;
      setEsSpa(esCentroSpa(c));
      // En clínica no se muestran servicios de spa.
      setServicios((page?.items || []).filter((x) => esCentroSpa(c) || !esAreaSpa(x.especialidad || x.area || x.nombre)));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const abrirNuevo = () => {
    setEditando(null);
    setForm({ ...VACIO, especialidad: filtroEsp || especialidades[0]?.nombre || "Spa / Centro de Estética" });
    setOpen(true);
  };

  const abrirEditar = (s) => {
    setEditando(s);
    setForm({
      especialidad: s.especialidad || "",
      categoria: s.categoria || "",
      nombre: s.nombre || "",
      prep_min: String(s.prep_min ?? 5),
      duracion_min: String(s.duracion_min ?? 45),
      limpieza_min: String(s.limpieza_min ?? 10),
      precio: String(s.precio ?? 0),
      recurso_tipo: s.recurso_tipo || "Cabina",
      insumos: s.insumos || "",
      requiere_medico: Boolean(s.requiere_medico),
      activo: s.activo !== false,
    });
    setOpen(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const payload = {
      ...form,
      nombre: form.nombre.trim(),
      prep_min: Number(form.prep_min || 0),
      duracion_min: Number(form.duracion_min || 30),
      limpieza_min: Number(form.limpieza_min || 0),
      precio: Number(form.precio || 0),
    };
    if (editando?.id) {
      await base44.entities.ServicioClinico.update(editando.id, payload);
      toast.success("Servicio actualizado.");
    } else {
      await base44.entities.ServicioClinico.create(await conCentro({ ...payload, orden: servicios.length + 1 }));
      toast.success("Servicio creado.");
    }
    setOpen(false);
    cargar();
  };

  const toggleActivo = async (s) => {
    const activo = s.activo === false;
    await base44.entities.ServicioClinico.update(s.id, { activo });
    setServicios((prev) => prev.map((x) => (x.id === s.id ? { ...x, activo } : x)));
  };

  const mover = async (listaVisible, idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= listaVisible.length) return;
    const a = listaVisible[idx];
    const b = listaVisible[target];
    await Promise.all([
      base44.entities.ServicioClinico.update(a.id, { orden: b.orden ?? target + 1 }),
      base44.entities.ServicioClinico.update(b.id, { orden: a.orden ?? idx + 1 }),
    ]);
    cargar();
  };

  const eliminar = async (s) => {
    if (!window.confirm(`¿Eliminar el servicio "${s.nombre}"?`)) return;
    await base44.entities.ServicioClinico.delete(s.id);
    setServicios((prev) => prev.filter((x) => x.id !== s.id));
    toast.success("Servicio eliminado.");
  };

  const cargarIniciales = async () => {
    setSembrando(true);
    try {
      const cId = await centroIdActual();
      const creados = await sembrarCatalogoInicialCentro(cId);
      toast.success(`Plantillas de Spa / Estética y Nutrición cargadas (${creados} servicios agregados).`);
      onSeeded?.();
      cargar();
    } finally {
      setSembrando(false);
    }
  };

  const visibles = servicios.filter((s) => !filtroEsp || s.especialidad === filtroEsp);

  return (
    <section className="surface mt-6 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Tag className="h-4 w-4 text-primary" /> Catálogo de Servicios, Tiempos, Recursos e Insumos
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Configura duración compuesta (preparación + tratamiento + limpieza), precio, recurso requerido e insumos por servicio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {esSpa && (
          <Button type="button" variant="outline" onClick={cargarIniciales} disabled={sembrando}>
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            {sembrando ? "Cargando…" : "Cargar catálogo inicial Spa"}
          </Button>
          )}
          <Button type="button" onClick={abrirNuevo}>
            <Plus className="h-3.5 w-3.5" /> Nuevo servicio
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select className="w-[260px]" value={filtroEsp} onChange={(e) => setFiltroEsp(e.target.value)}>
          <option value="">Todas las especialidades ({servicios.length})</option>
          {especialidades.map((e) => <option key={e.id} value={e.nombre}>{e.nombre}</option>)}
        </Select>
      </div>

      {cargando ? (
        <p className="text-[12px] text-muted-foreground">Cargando servicios…</p>
      ) : visibles.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-8 text-center text-[12px] text-muted-foreground">
          Sin servicios registrados. Pulsa "Nuevo servicio".
        </p>
      ) : (
        <div className="space-y-2">
          {visibles.map((s, idx) => {
            const totalMin = Number(s.prep_min || 0) + Number(s.duracion_min || 0) + Number(s.limpieza_min || 0);
            return (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] ${
                  s.activo === false ? "border-border/50 bg-secondary/30 opacity-60" : "border-border bg-card"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{s.nombre}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">{s.especialidad}</span>
                    {s.categoria && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{s.categoria}</span>}
                    {s.requiere_medico && (
                      <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Solo médico</span>
                    )}
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {totalMin} min ({s.prep_min || 0}+{s.duracion_min || 0}+{s.limpieza_min || 0})
                    </span>
                    <span>· Recurso: {s.recurso_tipo || "Consultorio"}</span>
                    {s.insumos && <span>· Insumos: {s.insumos}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-primary">${money(s.precio)}</span>
                  <button type="button" onClick={() => mover(visibles, idx, -1)} className="rounded border border-border p-1 hover:bg-secondary" title="Subir">
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => mover(visibles, idx, 1)} className="rounded border border-border p-1 hover:bg-secondary" title="Bajar">
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActivo(s)}
                    className={`rounded-md px-2 py-1 text-[10.5px] font-semibold ${s.activo === false ? "bg-secondary text-muted-foreground" : "bg-emerald-500/12 text-emerald-700"}`}
                  >
                    {s.activo === false ? "Inactivo" : "Activo"}
                  </button>
                  <button type="button" onClick={() => abrirEditar(s)} className="p-1 text-muted-foreground hover:text-foreground" title="Editar">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => eliminar(s)} className="p-1 text-muted-foreground hover:text-destructive" title="Eliminar">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar servicio" : "Nuevo servicio"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={guardar} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Especialidad">
                <Select value={form.especialidad} onChange={set("especialidad")}>
                  <option value="">Seleccione…</option>
                  {especialidades.map((e) => <option key={e.id} value={e.nombre}>{e.nombre}</option>)}
                </Select>
              </Field>
              <Field label="Categoría">
                <TextInput value={form.categoria} onChange={set("categoria")} placeholder="Faciales / Masoterapia / Nutrición" />
              </Field>
            </div>
            <Field label="Nombre del servicio">
              <TextInput value={form.nombre} onChange={set("nombre")} placeholder="Drenaje linfático manual" required />
            </Field>
            <div className="grid grid-cols-4 gap-2">
              <Field label="Prep. (min)">
                <TextInput type="number" min="0" value={form.prep_min} onChange={set("prep_min")} />
              </Field>
              <Field label="Trat. (min)">
                <TextInput type="number" min="5" value={form.duracion_min} onChange={set("duracion_min")} />
              </Field>
              <Field label="Limp. (min)">
                <TextInput type="number" min="0" value={form.limpieza_min} onChange={set("limpieza_min")} />
              </Field>
              <Field label="Precio ($)">
                <TextInput type="number" step="0.01" min="0" value={form.precio} onChange={set("precio")} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Recurso requerido">
                <Select value={form.recurso_tipo} onChange={set("recurso_tipo")}>
                  <option>Consultorio</option>
                  <option>Cabina</option>
                  <option>Cabina + Equipo</option>
                  <option>Zona húmeda</option>
                </Select>
              </Field>
              <Field label="Insumos asociados">
                <TextInput value={form.insumos} onChange={set("insumos")} placeholder="Aceite, gasas, gel…" />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-[12px]">
              <input
                type="checkbox"
                checked={form.requiere_medico}
                onChange={(e) => setForm((f) => ({ ...f, requiere_medico: e.target.checked }))}
              />
              Requiere personal médico autorizado (ej. inyectables MedSpa)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar servicio</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
