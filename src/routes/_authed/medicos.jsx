import { porCentro } from "@/lib/areas";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Clock, LogIn, LogOut, Pencil, Plus, Sparkles, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { invalidarCatalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { EQUIPO_SPA_DEMO } from "@/lib/especialidades";
import { resumenHorarios } from "@/lib/horarios";
import { useAuth } from "@/lib/AuthContext";
import useCentroActivo from "@/hooks/useCentroActivo";
import { obtenerContextoPanel } from "@/lib/contextoEspecialidad";
import PageHeader from "@/components/PageHeader";
import MedicoForm from "@/components/medicos/MedicoForm";
import { Button } from "@/components/forms/FormField";
import { money, toISODate } from "@/lib/clinica";

export const Route = createFileRoute("/_authed/medicos")({ component: Medicos });

function Medicos() {
  const { user } = useAuth();
  const { centro } = useCentroActivo();
  const ctx = obtenerContextoPanel({ user, centro });
  const [medicos, setMedicos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [sesiones, setSesiones] = useState([]);
  const [asistencias, setAsistencias] = useState([]);
  const [periodo, setPeriodo] = useState("mes");
  const [formOpen, setFormOpen] = useState(false);
  const [editar, setEditar] = useState(null);

  const hoy = toISODate(new Date());

  const cargar = async () => {
    const f = await filtroCentro();
    const [m, e, cons, asist] = await Promise.all([
      base44.entities.Medico.filter(f, { sort: "nombre_completo", limit: 100 }),
      base44.entities.Especialidad.filter(f, { sort: "orden", limit: 100 }),
      base44.entities.Consulta.filter(f, { sort: "-fecha_consulta", limit: 500 }),
      base44.entities.AsistenciaPersonal.filter({ ...f, fecha: hoy }, { limit: 100 }),
    ]);
    setMedicos(porCentro(m?.items || [], centro, "especialidad_principal"));
    setEspecialidades(porCentro(e?.items || [], centro, "nombre"));
    setSesiones(cons?.items || []);
    setAsistencias(asist?.items || []);
  };

  useEffect(() => {
    cargar();
  }, [centro?.id]);

  const sesionesPeriodo = useMemo(() => {
    const ahora = new Date();
    const hace7 = toISODate(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 6));
    const inicioMes = toISODate(new Date(ahora.getFullYear(), ahora.getMonth(), 1));
    return sesiones.filter((s) => {
      const f = String(s.fecha_consulta || "").slice(0, 10);
      if (periodo === "dia") return f === hoy;
      if (periodo === "semana") return f >= hace7 && f <= hoy;
      return f >= inicioMes;
    });
  }, [sesiones, periodo, hoy]);

  const marcarAsistencia = async (medico, tipo) => {
    const hora = new Date().toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });
    const existente = asistencias.find((a) => a.medico_id === medico.id);
    if (existente) {
      const patch = tipo === "entrada" ? { hora_entrada: hora } : { hora_salida: hora };
      await base44.entities.AsistenciaPersonal.update(existente.id, patch);
      setAsistencias((prev) => prev.map((a) => (a.id === existente.id ? { ...a, ...patch } : a)));
    } else {
      const creado = await base44.entities.AsistenciaPersonal.create(
        await conCentro({
          medico_id: medico.id,
          medico_nombre: medico.nombre_completo,
          fecha: hoy,
          hora_entrada: tipo === "entrada" ? hora : "",
          hora_salida: tipo === "salida" ? hora : "",
        })
      );
      setAsistencias((prev) => [...prev, creado]);
    }
    toast.success(`${tipo === "entrada" ? "Llegada" : "Salida"} registrada para ${medico.nombre_completo} (${hora}).`);
  };

  const totalClientesPeriodo = new Set(sesionesPeriodo.map((s) => s.paciente_id).filter(Boolean)).size;
  const totalProcedimientosPeriodo = sesionesPeriodo.reduce(
    (sum, s) => sum + (Array.isArray(s.procedimientos_lista) && s.procedimientos_lista.length > 0 ? s.procedimientos_lista.length : 1),
    0
  );

  const cargarEquipoDemo = async () => {
    const existentes = new Set(medicos.map((p) => (p.nombre_completo || "").trim().toLowerCase()));
    const faltantes = EQUIPO_SPA_DEMO.filter(
      (d) => !existentes.has((d.nombre_completo || "").trim().toLowerCase())
    );
    if (faltantes.length === 0) {
      toast.info("El equipo demo ya está cargado.");
      return;
    }
    await Promise.all(
      faltantes.map(async (d) =>
        base44.entities.Medico.create(
          await conCentro({
            ...d,
            horario: resumenHorarios(d.horarios_atencion),
            activo: true,
          })
        )
      )
    );
    invalidarCatalogo();
    toast.success(`Se agregaron ${faltantes.length} especialistas al equipo.`);
    cargar();
  };

  return (
    <div>
      <PageHeader
        eyebrow={ctx.esSpa ? "Control de personal y productividad · Spa" : "Staff y sedes"}
        title={ctx.esSpa ? "Personal y Terapeutas" : "Médicos"}
        description={
          ctx.esSpa
            ? "Control de llegada/salida, áreas capacitadas y procedimientos realizados por día, semana o mes."
            : "Especialidades, colegiatura MPPS, sede, horario y tarifa de cada profesional."
        }
      >
        <div className="flex rounded-lg border border-border bg-card p-0.5 text-[11.5px]">
          {[
            ["dia", "Hoy"],
            ["semana", "Semana"],
            ["mes", "Este mes"],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriodo(id)}
              className={`rounded-md px-2.5 py-1 font-semibold ${periodo === id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {lbl}
            </button>
          ))}
        </div>
        {ctx.esSpa && (
          <Button type="button" variant="outline" onClick={cargarEquipoDemo}>
            <Sparkles className="h-3.5 w-3.5" /> Cargar equipo demo
          </Button>
        )}
        <Button onClick={() => { setEditar(null); setFormOpen(true); }}>
          <Plus className="h-3.5 w-3.5" /> {ctx.esSpa ? "Agregar especialista / terapeuta" : "Nuevo médico"}
        </Button>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="field-label">Personal activo</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-primary">{medicos.length}</p>
        </div>
        <div className="surface p-4">
          <p className="field-label">Personas atendidas ({periodo === "dia" ? "hoy" : periodo === "semana" ? "7 días" : "mes"})</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-primary">{totalClientesPeriodo}</p>
        </div>
        <div className="surface p-4">
          <p className="field-label">Procedimientos realizados</p>
          <p className="mt-1 font-heading text-2xl font-semibold text-primary">{totalProcedimientosPeriodo}</p>
        </div>
      </div>

      {medicos.length === 0 ? (
        <div className="surface flex flex-col items-center gap-2 px-4 py-14 text-center">
          <Stethoscope className="h-7 w-7 text-muted-foreground/50" />
          <p className="text-[13px] font-medium">
            {ctx.esSpa ? "Sin especialistas o terapeutas registrados" : "Sin médicos registrados"}
          </p>
          <Button variant="outline" onClick={() => setFormOpen(true)}>Registrar el primero</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {medicos.map((m) => {
            const hechas = sesionesPeriodo.filter(
              (s) => s.medico_id === m.id || s.medico_nombre === m.nombre_completo
            );
            const clientesUnicos = new Set(hechas.map((s) => s.paciente_id).filter(Boolean)).size;
            const totalProcs = hechas.reduce(
              (sum, s) => sum + (Array.isArray(s.procedimientos_lista) && s.procedimientos_lista.length > 0 ? s.procedimientos_lista.length : 1),
              0
            );
            const ingresosGenerados = hechas.reduce((sum, s) => sum + Number(s.precio_procedimiento || 0), 0);
            const porArea = {};
            hechas.forEach((s) => {
              if (Array.isArray(s.procedimientos_lista) && s.procedimientos_lista.length > 0) {
                s.procedimientos_lista.forEach((pr) => {
                  const k = pr.nombre || pr.area || "Procedimiento";
                  porArea[k] = (porArea[k] || 0) + 1;
                });
              } else {
                const k = s.procedimiento_realizado || s.area_procedimiento || s.tipo_atencion || "Sesión";
                porArea[k] = (porArea[k] || 0) + 1;
              }
            });
            const asist = asistencias.find((a) => a.medico_id === m.id);

            const cargarEquipoDemo = async () => {
    const existentes = new Set(medicos.map((p) => (p.nombre_completo || "").trim().toLowerCase()));
    const faltantes = EQUIPO_SPA_DEMO.filter(
      (d) => !existentes.has((d.nombre_completo || "").trim().toLowerCase())
    );
    if (faltantes.length === 0) {
      toast.info("El equipo demo ya está cargado.");
      return;
    }
    await Promise.all(
      faltantes.map(async (d) =>
        base44.entities.Medico.create(
          await conCentro({
            ...d,
            horario: resumenHorarios(d.horarios_atencion),
            activo: true,
          })
        )
      )
    );
    invalidarCatalogo();
    toast.success(`Se agregaron ${faltantes.length} especialistas al equipo.`);
    cargar();
  };

  return (
              <div key={m.id} className="surface p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">{m.nombre_completo}</p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {m.especialidad_principal || (ctx.esSpa ? "Especialista Spa" : "General")}
                    </p>
                  </div>
                  <button
                    onClick={() => { setEditar(m); setFormOpen(true); }}
                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-secondary"
                    aria-label="Editar profesional"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                {(m.areas_capacitacion || []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {m.areas_capacitacion.map((ar) => (
                      <span key={ar} className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {ar}
                      </span>
                    ))}
                  </div>
                )}

                <dl className="space-y-1 text-[11.5px] text-muted-foreground">
                  <div className="flex justify-between gap-2"><dt>Horario</dt><dd className="font-medium text-foreground/80">{m.horario || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Personas atendidas</dt><dd className="font-semibold text-foreground">{clientesUnicos}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Procedimientos realizados</dt><dd className="font-bold text-primary">{totalProcs}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Ingresos generados</dt><dd className="font-bold text-emerald-700">${money(ingresosGenerados)}</dd></div>
                </dl>

                {Object.keys(porArea).length > 0 && (
                  <div className="rounded-lg bg-secondary/40 p-2 text-[10.5px] space-y-0.5">
                    <p className="font-semibold text-foreground/80">Detalle de procedimientos:</p>
                    {Object.entries(porArea).slice(0, 5).map(([k, cnt]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <span className="truncate">{k}</span>
                        <strong>{cnt}</strong>
                      </div>
                    ))}
                  </div>
                )}

                {/* Control de llegada y salida */}
                <div className="rounded-xl border border-border bg-secondary/25 p-2.5 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1">
                      <Clock className="h-3 w-3 text-primary" /> Asistencia ({hoy})
                    </span>
                    <span className="text-muted-foreground">
                      {asist?.hora_entrada ? `Ent: ${asist.hora_entrada}` : "Sin entrada"}
                      {asist?.hora_salida ? ` · Sal: ${asist.hora_salida}` : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => marcarAsistencia(m, "entrada")}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-500/20"
                    >
                      <LogIn className="h-3 w-3" /> Llegada
                    </button>
                    <button
                      type="button"
                      onClick={() => marcarAsistencia(m, "salida")}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-semibold text-amber-800 hover:bg-amber-500/20"
                    >
                      <LogOut className="h-3 w-3" /> Salida
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MedicoForm
        open={formOpen}
        onOpenChange={setFormOpen}
        medico={editar}
        especialidades={especialidades}
        onSaved={cargar}
      />
    </div>
  );
}
