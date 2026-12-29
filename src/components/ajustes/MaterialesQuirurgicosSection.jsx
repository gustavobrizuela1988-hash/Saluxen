import { useEffect, useState } from "react";
import { AlertTriangle, PackagePlus, Scissors, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";

const CATEGORIAS = [
  "Instrumental quirúrgico",
  "Material descartable",
  "Suturas y curas",
  "Anestesia / Medicación",
  "Reactivos / Laboratorio",
  "Otro insumo",
];

const ESTADOS = ["Disponible", "En esterilización", "Stock bajo", "Por vencer"];

export default function MaterialesQuirurgicosSection() {
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [form, setForm] = useState({
    nombre: "",
    categoria: CATEGORIAS[0],
    cantidad: "1",
    stock_minimo: "2",
    lote: "",
    fecha_vencimiento: "",
    estado: "Disponible",
    ubicacion: "",
  });

  const cargar = async () => {
    setCargando(true);
    try {
      const f = await filtroCentro();
      const page = await base44.entities.MaterialQuirurgico.filter(f, { sort: "-created_date", limit: 200 });
      setItems(page?.items || []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const agregar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const cant = Number(form.cantidad || 0);
    const min = Number(form.stock_minimo || 0);
    const estadoAuto = cant <= min && form.estado === "Disponible" ? "Stock bajo" : form.estado;
    const creado = await base44.entities.MaterialQuirurgico.create(
      await conCentro({
        ...form,
        nombre: form.nombre.trim(),
        cantidad: cant,
        stock_minimo: min,
        estado: estadoAuto,
      })
    );
    setItems((prev) => [creado, ...prev]);
    setForm((f) => ({ ...f, nombre: "", cantidad: "1", lote: "", fecha_vencimiento: "", ubicacion: "" }));
    toast.success("Material / instrumental registrado.");
  };

  const ajustarStock = async (item, delta) => {
    const nueva = Math.max(0, Number(item.cantidad || 0) + delta);
    const estado = nueva <= Number(item.stock_minimo || 0) ? "Stock bajo" : "Disponible";
    await base44.entities.MaterialQuirurgico.update(item.id, { cantidad: nueva, estado });
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, cantidad: nueva, estado } : x)));
  };

  const cambiarEstado = async (item, estado) => {
    await base44.entities.MaterialQuirurgico.update(item.id, { estado });
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, estado } : x)));
  };

  const eliminar = async (id) => {
    if (!window.confirm("¿Eliminar este material del inventario quirúrgico?")) return;
    await base44.entities.MaterialQuirurgico.delete(id);
    setItems((prev) => prev.filter((x) => x.id !== id));
    toast.success("Material eliminado.");
  };

  return (
    <section className="surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <Scissors className="h-4 w-4 text-primary" /> Control de Materiales Quirúrgicos, Instrumental e Insumos
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Acceso exclusivo para administradores / personal autorizado. Controla stock, esterilización, lotes y vencimientos.
          </p>
        </div>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
          {items.length} registros
        </span>
      </div>

      <form onSubmit={agregar} className="grid gap-2.5 rounded-xl border border-border bg-secondary/30 p-3.5 sm:grid-cols-4">
        <Field label="Material / Instrumental" className="sm:col-span-2">
          <TextInput value={form.nombre} onChange={set("nombre")} placeholder="Ej. Pinza Kelly curva / Sutura Nylon 3-0" required />
        </Field>
        <Field label="Categoría">
          <Select value={form.categoria} onChange={set("categoria")}>
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Ubicación / Área">
          <TextInput value={form.ubicacion} onChange={set("ubicacion")} placeholder="Quirófano 1 / CEYE" />
        </Field>
        <Field label="Cantidad actual">
          <TextInput type="number" min="0" value={form.cantidad} onChange={set("cantidad")} />
        </Field>
        <Field label="Stock mínimo">
          <TextInput type="number" min="0" value={form.stock_minimo} onChange={set("stock_minimo")} />
        </Field>
        <Field label="Lote">
          <TextInput value={form.lote} onChange={set("lote")} placeholder="L-2026-01" />
        </Field>
        <Field label="Vencimiento / Esterilización">
          <TextInput type="date" value={form.fecha_vencimiento} onChange={set("fecha_vencimiento")} />
        </Field>
        <div className="sm:col-span-4 flex justify-end">
          <Button type="submit">
            <PackagePlus className="h-3.5 w-3.5" /> Registrar material / instrumental
          </Button>
        </div>
      </form>

      {cargando ? (
        <p className="text-[12px] text-muted-foreground">Cargando inventario quirúrgico…</p>
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-[12px] text-muted-foreground">
          Aún no hay materiales quirúrgicos o insumos registrados.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((m) => {
            const bajo = Number(m.cantidad || 0) <= Number(m.stock_minimo || 0);
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-[12px]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{m.nombre}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">{m.categoria}</span>
                    {bajo && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                        <AlertTriangle className="h-3 w-3" /> Stock bajo
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {m.ubicacion ? `${m.ubicacion} · ` : ""}
                    {m.lote ? `Lote ${m.lote} · ` : ""}
                    {m.fecha_vencimiento ? `Vence/Est.: ${m.fecha_vencimiento} · ` : ""}
                    Mínimo: {m.stock_minimo || 0}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-border bg-secondary/40">
                    <button type="button" onClick={() => ajustarStock(m, -1)} className="px-2 py-1 font-bold hover:bg-secondary">-</button>
                    <span className="px-2.5 font-mono font-bold">{m.cantidad ?? 0}</span>
                    <button type="button" onClick={() => ajustarStock(m, 1)} className="px-2 py-1 font-bold hover:bg-secondary">+</button>
                  </div>
                  <Select className="h-8 w-[145px] text-[11px]" value={m.estado || "Disponible"} onChange={(e) => cambiarEstado(m, e.target.value)}>
                    {ESTADOS.map((es) => <option key={es}>{es}</option>)}
                  </Select>
                  <button
                    type="button"
                    onClick={() => eliminar(m.id)}
                    className="p-1.5 text-muted-foreground hover:text-destructive"
                    title="Eliminar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
