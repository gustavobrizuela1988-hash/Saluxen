import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { invalidarCatalogo } from "@/lib/catalogo";
import { conCentro } from "@/lib/centroActual";
import { CAPACIDADES_ESPECIALIDAD } from "@/lib/especialidades";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { parseCampos } from "@/lib/clinica";

const FILA = { clave: "", etiqueta: "", tipo: "texto", opciones: "" };

export default function EspecialidadForm({ open, onOpenChange, especialidad, onSaved }) {
  const [form, setForm] = useState({ nombre: "", descripcion: "", activa: true, orden: 10, capacidades: [] });
  const [filas, setFilas] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (especialidad) {
      setForm({
        nombre: especialidad.nombre || "",
        descripcion: especialidad.descripcion || "",
        activa: especialidad.activa !== false,
        orden: especialidad.orden || 10,
        capacidades: Array.isArray(especialidad.capacidades) ? especialidad.capacidades : [],
      });
      setFilas(parseCampos(especialidad.campos || []));
    } else {
      setForm({ nombre: "", descripcion: "", activa: true, orden: 10, capacidades: [] });
      setFilas([]);
    }
  }, [open, especialidad]);

  const actualizarFila = (i, key, valor) =>
    setFilas((prev) => prev.map((f, idx) => (idx === i ? { ...f, [key]: valor } : f)));

  const moverFila = (i, dir) => {
    setFilas((prev) => {
      const target = i + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[i], copy[target]] = [copy[target], copy[i]];
      return copy;
    });
  };

  const toggleCapacidad = (id) => {
    setForm((f) => ({
      ...f,
      capacidades: f.capacidades.includes(id)
        ? f.capacidades.filter((x) => x !== id)
        : [...f.capacidades, id],
    }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setError("El nombre de la especialidad es obligatorio.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion,
        activa: form.activa,
        orden: Number(form.orden || 10),
        capacidades: form.capacidades,
        version_plantilla: Number(especialidad?.version_plantilla || 0) + 1,
        campos: filas
          .filter((f) => f.clave.trim() && f.etiqueta.trim())
          .map((f) => `${f.clave.trim()}|${f.etiqueta.trim()}|${f.tipo}${f.tipo === "seleccion" ? `|${f.opciones}` : ""}`),
      };
      if (especialidad?.id) await base44.entities.Especialidad.update(especialidad.id, payload);
      else await base44.entities.Especialidad.create(await conCentro(payload));
      invalidarCatalogo();
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "No se pudo guardar la especialidad.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{especialidad ? "Editar especialidad" : "Nueva especialidad"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={guardar} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1.6fr_100px_110px]">
            <Field label="Nombre">
              <TextInput value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Spa / Centro de Estética" />
            </Field>
            <Field label="Orden">
              <TextInput type="number" value={form.orden} onChange={(e) => setForm((f) => ({ ...f, orden: e.target.value }))} />
            </Field>
            <Field label="Estado">
              <Select value={form.activa ? "1" : "0"} onChange={(e) => setForm((f) => ({ ...f, activa: e.target.value === "1" }))}>
                <option value="1">Activa</option>
                <option value="0">Inactiva</option>
              </Select>
            </Field>
          </div>

          <Field label="Descripción">
            <TextInput value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} />
          </Field>

          <div className="rounded-xl border border-border bg-secondary/25 p-3">
            <p className="field-label mb-2">Módulos y capacidades activas en esta especialidad</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {CAPACIDADES_ESPECIALIDAD.map((cap) => (
                <label key={cap.id} className="flex cursor-pointer items-center gap-2 rounded-lg bg-card px-2.5 py-1.5 text-[11.5px] border border-border/70">
                  <input
                    type="checkbox"
                    checked={form.capacidades.includes(cap.id)}
                    onChange={() => toggleCapacidad(cap.id)}
                    className="rounded border-border text-primary"
                  />
                  <span>{cap.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="field-label">Campos clínicos de la plantilla (reordenables sin alterar consultas previas)</p>
              <button
                type="button"
                onClick={() => setFilas((f) => [...f, { ...FILA }])}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-secondary"
              >
                <Plus className="h-3 w-3" /> Añadir campo
              </button>
            </div>
            <div className="space-y-2">
              {filas.length === 0 && (
                <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[11.5px] text-muted-foreground">
                  Sin campos adicionales. La especialidad usará los campos base.
                </p>
              )}
              {filas.map((fila, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_105px_56px_28px] gap-1.5">
                  <TextInput placeholder="clave" value={fila.clave} onChange={(e) => actualizarFila(i, "clave", e.target.value)} />
                  <TextInput placeholder="Etiqueta" value={fila.etiqueta} onChange={(e) => actualizarFila(i, "etiqueta", e.target.value)} />
                  <Select value={fila.tipo} onChange={(e) => actualizarFila(i, "tipo", e.target.value)}>
                    <option value="texto">Texto</option>
                    <option value="numero">Número</option>
                    <option value="seleccion">Selección</option>
                  </Select>
                  <div className="flex gap-0.5">
                    <button type="button" onClick={() => moverFila(i, -1)} className="flex-1 rounded border border-border hover:bg-secondary" title="Subir">
                      <ArrowUp className="mx-auto h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => moverFila(i, 1)} className="flex-1 rounded border border-border hover:bg-secondary" title="Bajar">
                      <ArrowDown className="mx-auto h-3 w-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilas((prev) => prev.filter((_, idx) => idx !== i))}
                    className="rounded-md border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Quitar campo"
                  >
                    <Trash2 className="mx-auto h-3.5 w-3.5" />
                  </button>
                  {fila.tipo === "seleccion" && (
                    <TextInput
                      className="col-span-5"
                      placeholder="Opciones separadas por coma"
                      value={fila.opciones}
                      onChange={(e) => actualizarFila(i, "opciones", e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] font-medium text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
