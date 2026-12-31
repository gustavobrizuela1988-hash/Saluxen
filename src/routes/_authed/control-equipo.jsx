import { porCentro } from "@/lib/areas";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, CheckCircle2, Clock, LogIn, LogOut, Pencil, Plus, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { invalidarCatalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { EQUIPO_SPA_DEMO } from "@/lib/especialidades";
import { DIAS_ORDEN, resumenHorarios } from "@/lib/horarios";
import { toISODate } from "@/lib/clinica";
import { useAuth } from "@/lib/AuthContext";
import useCentroActivo from "@/hooks/useCentroActivo";
import { obtenerContextoPanel } from "@/lib/contextoEspecialidad";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/forms/FormField";
import MedicoForm from "@/components/medicos/MedicoForm";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/control-equipo")({ component: ControlEquipo });

const DIA_SEMANA_HOY = () => {
  const mapa = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  return mapa[new Date().getDay()];
};

const horaActual = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function ControlEquipo() {
  const { user } = useAuth();
  const { centro } = useCentroActivo();
  const ctx = obtenerContextoPanel({ user, centro });

  const [personal, setPersonal] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [asistencia, setAsistencia] = useState([]);
  const [diaFiltro, setDiaFiltro] = useState(DIA_SEMANA_HOY());
  const [editando, setEditando] = useState(null);
  const [nuevo, setNuevo] = useState(false);
  const [cargando, setCargando] = useState(true);
  const hoy = toISODate(new Date());

  const cargar = async () => {
    setCargando(true);
    try {
      const f = await filtroCentro();
      const [mRes, eRes, aRes] = await Promise.all([
        base44.entities.Medico.filter(f, { limit: 200 }),
        base44.entities.Especialidad.filter(f, { limit: 100 }),
        base44.entities.AsistenciaPersonal.filter({ ...f, fecha: hoy }, { limit: 200 }).catch(() => ({ items: [] })),
      ]);
      setPersonal(porCentro(mRes?.items || [], centro, "especialidad_principal").filter((m) => m.activo !== false));
      setEspecialidades(porCentro(eRes?.items || [], centro, "nombre"));
      setAsistencia(aRes?.items || []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [centro?.id]);

  const cargarEquipoDemo = async () => {
    const existentes = new Set(personal.map((p) => (p.nombre_completo || "").trim().toLowerCase()));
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

  const marcarLlegada = async (m) => {
    const reg = asistencia.find((a) => a.medico_id === m.id);
    const ahora = horaActual();
    if (reg) {
      await base44.entities.AsistenciaPersonal.update(reg.id, { hora_llegada: ahora, estado: "En turno" });
    } else {
      await base44.entities.AsistenciaPersonal.create(
        await conCentro({
          medico_id: m.id,
          medico_nombre: m.nombre_completo,
          fecha: hoy,
          hora_llegada: ahora,
          hora_salida: "",
          estado: "En turno",
        })
      );
    }
    toast.success(`Llegada registrada: ${m.nombre_completo} (${ahora})`);
    cargar();
  };

  const marcarSalida = async (m) => {
    const reg = asistencia.find((a) => a.medico_id === m.id);
    const ahora = horaActual();
    if (reg) {
      await base44.entities.AsistenciaPersonal.update(reg.id, { hora_salida: ahora, estado: "Finalizado" });
    } else {
      await base44.entities.AsistenciaPersonal.create(
        await conCentro({
          medico_id: m.id,
          medico_nombre: m.nombre_completo,
          fecha: hoy,
          hora_llegada: "",
          hora_salida: ahora,
          estado: "Finalizado",
        })
      );
    }
    toast.success(`Salida registrada: ${m.nombre_completo} (${ahora})`);
    cargar();
  };

  const capacidadTotal = useMemo(
    () => personal.reduce((acc, p) => acc + Number(p.max_pacientes_dia || 0), 0),
    [personal]
  );

  const enTurnoHoy = useMemo(
    () => asistencia.filter((a) => a.hora_llegada && !a.hora_salida).length,
    [asistencia]
  );

  const programadosDia = useMemo(() => {
    if (!diaFiltro) return personal;
    return personal.filter((p) =>
      Array.isArray(p.horarios_atencion) && p.horarios_atencion.some((h) => h.dia === diaFiltro)
    );
  }, [personal, diaFiltro]);

  return (
    <div>
      <PageHeader
        eyebrow="Gestión de talento y turnos"
        title="Control de Equipo"
        description="Visualiza cuánto personal tienes activo, sus horarios por día, áreas asignadas y registro de llegada y salida."
      >
        {ctx.esSpa && (
          <Button type="button" variant="outline" onClick={cargarEquipoDemo}>
            <Sparkles className="h-3.5 w-3.5" /> Cargar equipo demo de Spa
          </Button>
        )}
        <Button onClick={() => setNuevo(true)}>
          <Plus className="h-3.5 w-3.5" /> Agregar especialista
        </Button>
      </PageHeader>

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <div className="surface p-4">
          <div className="flex items-center justify-between">
            <p className="field-label">Personal total</p>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1 font-heading text-2xl font-semibold">{personal.length}</p>
          <p className="text-[11px] text-muted-foreground">Especialistas activos</p>
        </div>
        <div className="surface p-4">
          <div className="flex items-center justify-between">
            <p className="field-label">En turno ahora</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-heading text-2xl font-semibold text-emerald-700">{enTurnoHoy}</p>
          <p className="text-[11px] text-muted-foreground">Con llegada marcada hoy</p>
        </div>
        <div className="surface p-4">
          <div className="flex items-center justify-between">
            <p className="field-label">Programados ({diaFiltro || "Todos"})</p>
            <CalendarClock className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1 font-heading text-2xl font-semibold">{programadosDia.length}</p>
          <p className="text-[11px] text-muted-foreground">Según horario asignado</p>
        </div>
        <div className="surface p-4">
          <div className="flex items-center justify-between">
            <p className="field-label">Capacidad diaria</p>
            <Clock className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1 font-heading text-2xl font-semibold">{capacidadTotal}</p>
          <p className="text-[11px] text-muted-foreground">Clientes máximos/día</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDiaFiltro("")}
          className={cn(
            "rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all",
            !diaFiltro ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-secondary"
          )}
        >
          Todos los días
        </button>
        {DIAS_ORDEN.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDiaFiltro(d)}
            className={cn(
              "rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all",
              diaFiltro === d ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-secondary"
            )}
          >
            {d}
          </button>
        ))}
      </div>

      {cargando ? (
        <div className="h-48 animate-pulse rounded-2xl bg-secondary/60" />
      ) : programadosDia.length === 0 ? (
        <div className="surface flex flex-col items-center gap-3 px-6 py-14 text-center">
          <Users className="h-8 w-8 text-muted-foreground/50" />
          <p className="text-[14px] font-semibold">
            {personal.length === 0 ? "No hay personal registrado todavía" : `No hay personal programado para ${diaFiltro}`}
          </p>
          <p className="max-w-md text-[12.5px] text-muted-foreground">
            {personal.length === 0
              ? "Agrega especialistas manualmente o carga el equipo demo de Spa para ver sus horarios y áreas."
              : "Cambia el día seleccionado o edita los horarios de tu equipo."}
          </p>
          <div className="flex flex-wrap gap-2">
            {ctx.esSpa && personal.length === 0 && (
              <Button type="button" variant="outline" onClick={cargarEquipoDemo}>
                <Sparkles className="h-3.5 w-3.5" /> Cargar equipo demo de Spa
              </Button>
            )}
            <Button onClick={() => setNuevo(true)}>
              <Plus className="h-3.5 w-3.5" /> Agregar especialista
            </Button>
          </div>
        </div>
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-b border-border bg-secondary/40 text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-4 py-3">Especialista / Rol</th>
                <th className="px-4 py-3">Áreas capacitadas</th>
                <th className="px-4 py-3">Horarios</th>
                <th className="px-4 py-3">Asistencia hoy ({hoy})</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {programadosDia.map((m) => {
                const reg = asistencia.find((a) => a.medico_id === m.id);
                const bloques = Array.isArray(m.horarios_atencion) ? m.horarios_atencion : [];
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="text-[13.5px] font-semibold text-foreground">{m.nombre_completo}</p>
                      <p className="text-[11.5px] font-medium text-primary">{m.especialidad_principal || "Especialista"}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {m.telefono || "Sin teléfono"} · Máx. {m.max_pacientes_dia || 0}/día
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex max-w-[260px] flex-wrap gap-1">
                        {(m.areas_capacitacion || []).length > 0 ? (
                          m.areas_capacitacion.map((ar) => (
                            <span key={ar} className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-medium text-foreground">
                              {ar}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Sin áreas asignadas</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11.5px]">
                      {bloques.length > 0 ? (
                        <div className="space-y-0.5">
                          {bloques.map((b, idx) => (
                            <p key={idx} className={cn(b.dia === diaFiltro ? "font-semibold text-primary" : "text-muted-foreground")}>
                              {b.dia}: {b.inicio} – {b.fin}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{m.horario || "Sin horario definido"}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1 text-[11.5px]">
                        <p className="text-muted-foreground">
                          Llegada: <strong className="text-foreground">{reg?.hora_llegada || "—"}</strong> · Salida:{" "}
                          <strong className="text-foreground">{reg?.hora_salida || "—"}</strong>
                        </p>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => marcarLlegada(m)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20"
                          >
                            <LogIn className="h-3 w-3" /> Llegada
                          </button>
                          <button
                            type="button"
                            onClick={() => marcarSalida(m)}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/20"
                          >
                            <LogOut className="h-3 w-3" /> Salida
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setEditando(m)}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-[11.5px] font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <Pencil className="h-3 w-3" /> Editar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <MedicoForm
        open={nuevo || !!editando}
        onOpenChange={(v) => {
          if (!v) {
            setNuevo(false);
            setEditando(null);
          }
        }}
        medico={editando}
        especialidades={especialidades}
        onSaved={cargar}
      />
    </div>
  );
}
