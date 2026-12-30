import { useEffect, useState } from "react";
import { AlertTriangle, Cpu, Plus, ShieldAlert, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { conCentro } from "@/lib/centroActual";
import { asegurarReglasYProtocolos, crearRecursoPorDefectoSiVacio } from "@/lib/seguridadClinica";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";

export default function RecursosYProtocolosPanel({ open, onOpenChange, onUpdated }) {
  const [tab, setTab] = useState("recursos");
  const [recursos, setRecursos] = useState([]);
  const [reglas, setReglas] = useState([]);
  const [protocolos, setProtocolos] = useState([]);
  const [nuevoRec, setNuevoRec] = useState({ nombre: "", tipo: "Cabina", aforo: "1", mantenimiento_cada_horas: "80" });
  const [nuevaRegla, setNuevaRegla] = useState({ clave: "", nombre: "", nivel: "roja", descripcion: "" });
  const [nuevoProto, setNuevoProto] = useState({ semana: "", titulo: "", permitidas: "", prohibidas: "" });

  const cargar = async () => {
    const [recs, seg] = await Promise.all([crearRecursoPorDefectoSiVacio(), asegurarReglasYProtocolos()]);
    setRecursos(recs);
    setReglas(seg.reglas);
    setProtocolos(seg.protocolos);
  };

  useEffect(() => {
    if (open) cargar();
  }, [open]);

  const agregarRecurso = async (e) => {
    e.preventDefault();
    if (!nuevoRec.nombre.trim()) return;
    const c = await base44.entities.RecursoClinico.create(
      await conCentro({
        ...nuevoRec,
        aforo: Number(nuevoRec.aforo || 1),
        mantenimiento_cada_horas: Number(nuevoRec.mantenimiento_cada_horas || 80),
        horas_uso: 0,
        estado: "Operativo",
      })
    );
    setRecursos((p) => [...p, c]);
    setNuevoRec({ nombre: "", tipo: "Cabina", aforo: "1", mantenimiento_cada_horas: "80" });
    onUpdated?.();
    toast.success("Recurso agregado.");
  };

  const registrarMantenimiento = async (r) => {
    const hoy = new Date().toISOString().slice(0, 10);
    await base44.entities.RecursoClinico.update(r.id, { horas_uso: 0, ultimo_mantenimiento: hoy, estado: "Operativo" });
    setRecursos((p) => p.map((x) => (x.id === r.id ? { ...x, horas_uso: 0, ultimo_mantenimiento: hoy, estado: "Operativo" } : x)));
    toast.success(`Mantenimiento/limpieza registrado para ${r.nombre}.`);
  };

  const agregarRegla = async (e) => {
    e.preventDefault();
    if (!nuevaRegla.nombre.trim()) return;
    const clave = (nuevaRegla.clave || nuevaRegla.nombre).toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const c = await base44.entities.ReglaContraindicacion.create(await conCentro({ ...nuevaRegla, clave, activa: true }));
    setReglas((p) => [...p, c]);
    setNuevaRegla({ clave: "", nombre: "", nivel: "roja", descripcion: "" });
    onUpdated?.();
    toast.success("Regla de contraindicación guardada.");
  };

  const toggleRegla = async (r) => {
    const activa = r.activa === false;
    await base44.entities.ReglaContraindicacion.update(r.id, { activa });
    setReglas((p) => p.map((x) => (x.id === r.id ? { ...x, activa } : x)));
    onUpdated?.();
  };

  const agregarProtocolo = async (e) => {
    e.preventDefault();
    if (!nuevoProto.semana.trim() || !nuevoProto.titulo.trim()) return;
    const c = await base44.entities.ProtocoloPostOp.create(await conCentro({ ...nuevoProto, activo: true }));
    setProtocolos((p) => [...p, c]);
    setNuevoProto({ semana: "", titulo: "", permitidas: "", prohibidas: "" });
    onUpdated?.();
    toast.success("Protocolo postoperatorio agregado.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Cabinas, Equipos, Contraindicaciones y Protocolos</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
          {[
            ["recursos", "Cabinas, Equipos y Zonas Húmedas", Cpu],
            ["reglas", "Contraindicaciones y Banderas Rojas", ShieldAlert],
            ["protocolos", "Protocolos Postoperatorios", AlertTriangle],
          ].map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold ${
                tab === id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {lbl}
            </button>
          ))}
        </div>

        {tab === "recursos" && (
          <div className="space-y-4">
            <form onSubmit={agregarRecurso} className="grid gap-2 rounded-xl border border-border bg-secondary/25 p-3 sm:grid-cols-4 items-end">
              <Field label="Nombre del recurso" className="sm:col-span-2">
                <TextInput value={nuevoRec.nombre} onChange={(e) => setNuevoRec((f) => ({ ...f, nombre: e.target.value }))} placeholder="Cabina 3 / Criolipólisis" required />
              </Field>
              <Field label="Tipo">
                <Select value={nuevoRec.tipo} onChange={(e) => setNuevoRec((f) => ({ ...f, tipo: e.target.value }))}>
                  <option>Cabina</option>
                  <option>Equipo</option>
                  <option>Zona húmeda</option>
                  <option>Consultorio</option>
                </Select>
              </Field>
              <Field label="Aforo / Mant. (h)">
                <div className="grid grid-cols-2 gap-1.5">
                  <TextInput type="number" min="1" value={nuevoRec.aforo} onChange={(e) => setNuevoRec((f) => ({ ...f, aforo: e.target.value }))} title="Aforo máximo" />
                  <TextInput type="number" min="1" value={nuevoRec.mantenimiento_cada_horas} onChange={(e) => setNuevoRec((f) => ({ ...f, mantenimiento_cada_horas: e.target.value }))} title="Horas para mantenimiento" />
                </div>
              </Field>
              <div className="sm:col-span-4 flex justify-end">
                <Button type="submit"><Plus className="h-3.5 w-3.5" /> Agregar recurso</Button>
              </div>
            </form>

            <div className="space-y-2">
              {recursos.map((r) => {
                const alerta = Number(r.horas_uso || 0) >= Number(r.mantenimiento_cada_horas || 80);
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-[12px]">
                    <div>
                      <p className="font-semibold">{r.nombre} <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-[10px]">{r.tipo}</span></p>
                      <p className="text-[11px] text-muted-foreground">
                        Aforo: {r.aforo || 1} · Uso acumulado: {Number(r.horas_uso || 0).toFixed(1)}h / {r.mantenimiento_cada_horas || 80}h
                        {r.ultimo_mantenimiento ? ` · Últ. mant.: ${r.ultimo_mantenimiento}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {alerta && <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Requiere mant./limpieza</span>}
                      <Button type="button" variant="outline" onClick={() => registrarMantenimiento(r)} className="h-8 text-[11px]">
                        <Wrench className="h-3 w-3" /> Registrar mant./agua
                      </Button>
                      <button
                        type="button"
                        onClick={async () => { await base44.entities.RecursoClinico.delete(r.id); setRecursos((p) => p.filter((x) => x.id !== r.id)); }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "reglas" && (
          <div className="space-y-4">
            <form onSubmit={agregarRegla} className="grid gap-2 rounded-xl border border-border bg-secondary/25 p-3 sm:grid-cols-3 items-end">
              <Field label="Nombre de condición / bandera" className="sm:col-span-2">
                <TextInput value={nuevaRegla.nombre} onChange={(e) => setNuevaRegla((f) => ({ ...f, nombre: e.target.value }))} placeholder="Ej. Tatuaje reciente en zona" required />
              </Field>
              <Field label="Nivel">
                <Select value={nuevaRegla.nivel} onChange={(e) => setNuevaRegla((f) => ({ ...f, nivel: e.target.value }))}>
                  <option value="roja">Bandera Roja (Bloquea cita)</option>
                  <option value="amarilla">Alerta Amarilla (Precaución)</option>
                </Select>
              </Field>
              <Field label="Descripción clínica" className="sm:col-span-3">
                <div className="flex gap-2">
                  <TextInput value={nuevaRegla.descripcion} onChange={(e) => setNuevaRegla((f) => ({ ...f, descripcion: e.target.value }))} placeholder="Conducta clínica sugerida…" />
                  <Button type="submit" className="shrink-0"><Plus className="h-3.5 w-3.5" /> Agregar</Button>
                </div>
              </Field>
            </form>
            <div className="space-y-1.5">
              {reglas.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[12px]">
                  <div>
                    <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${r.nivel === "roja" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                      {r.nivel === "roja" ? "Roja" : "Amarilla"}
                    </span>
                    <span className="font-semibold">{r.nombre}</span>
                    {r.descripcion && <p className="text-[11px] text-muted-foreground">{r.descripcion}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleRegla(r)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold ${r.activa !== false ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"}`}
                  >
                    {r.activa !== false ? "Activa" : "Inactiva"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "protocolos" && (
          <div className="space-y-4">
            <form onSubmit={agregarProtocolo} className="grid gap-2 rounded-xl border border-border bg-secondary/25 p-3 sm:grid-cols-2">
              <Field label="Semana de recuperación">
                <TextInput value={nuevoProto.semana} onChange={(e) => setNuevoProto((f) => ({ ...f, semana: e.target.value }))} placeholder="Semana 2–3" required />
              </Field>
              <Field label="Título del protocolo">
                <TextInput value={nuevoProto.titulo} onChange={(e) => setNuevoProto((f) => ({ ...f, titulo: e.target.value }))} placeholder="Post-abdominoplastia" required />
              </Field>
              <Field label="Técnicas permitidas">
                <TextInput value={nuevoProto.permitidas} onChange={(e) => setNuevoProto((f) => ({ ...f, permitidas: e.target.value }))} />
              </Field>
              <Field label="Técnicas prohibidas">
                <TextInput value={nuevoProto.prohibidas} onChange={(e) => setNuevoProto((f) => ({ ...f, prohibidas: e.target.value }))} />
              </Field>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit"><Plus className="h-3.5 w-3.5" /> Guardar protocolo</Button>
              </div>
            </form>
            <div className="space-y-2">
              {protocolos.map((p) => (
                <div key={p.id} className="rounded-xl border border-border bg-card p-3 text-[12px]">
                  <p className="font-semibold text-primary">{p.semana} · {p.titulo}</p>
                  <p className="mt-1 text-[11px]"><strong className="text-emerald-700">Permitidas:</strong> {p.permitidas}</p>
                  <p className="text-[11px]"><strong className="text-rose-700">Prohibidas:</strong> {p.prohibidas}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
