import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import useCentroActivo from "@/hooks/useCentroActivo";
import { useAuth } from "@/lib/AuthContext";
import { obtenerContextoPanel } from "@/lib/contextoEspecialidad";
import { Users, Stethoscope, CalendarDays, Receipt, AlertTriangle, Plus, ArrowUpRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { catalogo, datosConCache } from "@/lib/catalogo";
import PageHeader from "@/components/PageHeader";
import KpiCard from "@/components/dashboard/KpiCard";
import ConsultasPorEspecialidad from "@/components/dashboard/ConsultasPorEspecialidad";
import Cie10Frecuentes from "@/components/dashboard/Cie10Frecuentes";
import PipelinePresupuestos from "@/components/dashboard/PipelinePresupuestos";
import CitasHoy from "@/components/dashboard/CitasHoy";
import { toISODate } from "@/lib/clinica";
import { filtroCentro } from "@/lib/centroActual";

export const Route = createFileRoute("/_authed/")({ component: Panel });

const ICONS = [Users, Stethoscope, CalendarDays, Receipt, AlertTriangle];

const selectClass =
  "h-9 rounded-lg border border-border bg-card px-3 text-[12.5px] font-medium text-foreground shadow-sm outline-none transition-colors focus:border-primary/60";

// El propietario no trabaja dentro de los módulos: su pantalla es la base de
// clientes. Solo ve el panel clínico cuando entra a un centro.
function Panel() {
  const { esPropietario, enCentro, cargando } = useCentroActivo();
  const navigate = useNavigate();

  useEffect(() => {
    if (!cargando && esPropietario && !enCentro) navigate({ to: "/plataforma", replace: true });
  }, [cargando, esPropietario, enCentro]);

  if (cargando || (esPropietario && !enCentro)) {
    return <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />;
  }
  return <PanelEjecutivo />;
}

function PanelEjecutivo() {
  const { user } = useAuth();
  const { centro } = useCentroActivo();
  const ctx = obtenerContextoPanel({ user, centro });
  const [especialidades, setEspecialidades] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [especialidad, setEspecialidad] = useState(() => ctx.especialidadActiva || "");
  const [medico, setMedico] = useState("");
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    if (ctx.especialidadActiva && !especialidad) {
      setEspecialidad(ctx.especialidadActiva);
    }
  }, [ctx.especialidadActiva]);

  useEffect(() => {
    Promise.all([
      catalogo.especialidades(),
      catalogo.medicos(),
    ]).then(([e, m]) => {
      setEspecialidades(e);
      setMedicos(m);
    });
  }, []);

  useEffect(() => {
    let activo = true;
    const ahora = new Date();
    const inicioMes = toISODate(new Date(ahora.getFullYear(), ahora.getMonth(), 1));
    const hoy = toISODate(ahora);
    const query = {};
    if (especialidad) query.especialidad = especialidad;
    if (medico) query.medico_nombre = medico;

    datosConCache(`panel:${especialidad}|${medico}|${hoy}`, async () => {
      const f = await filtroCentro();
      const [pacientes, consultasMes, citasHoyCount, alergias, aggEsp, aggCie, aggPipe, citasHoy] =
        await Promise.all([
          base44.entities.Paciente.count(f),
          base44.entities.Consulta.count({ ...f, ...query, fecha_consulta: { $gte: inicioMes } }),
          base44.entities.Cita.count({ ...f, fecha_cita: hoy }),
          base44.entities.Paciente.count({ ...f, alergias_criticas: { $ne: "" } }),
          base44.entities.Consulta.aggregate({ query: { ...f, ...query }, groupBy: "especialidad" }),
          base44.entities.Consulta.aggregate({ query: { ...f, ...query }, groupBy: "diagnostico_descripcion" }),
          base44.entities.Tratamiento.aggregate({ query: f, groupBy: "etapa", sum: ["monto_total"] }),
          base44.entities.Cita.filter({ ...f, fecha_cita: hoy }, { sort: "hora_cita", limit: 20 }),
        ]);

      const aprobados = (aggPipe?.rows || [])
        .filter((r) => r.etapa === "Aprobado" || r.etapa === "En Ejecución")
        .reduce((total, r) => total + (r.count || 0), 0);

      return {
        kpis: [
          { label: "Pacientes activos", value: String(pacientes ?? 0), hint: "Directorio clínico · Ver detalle", tone: "teal", to: "/pacientes" },
          { label: "Consultas del mes", value: String(consultasMes ?? 0), hint: "Mes en curso · Ver detalle", tone: "teal", to: "/consultas" },
          { label: "Citas de hoy", value: String(citasHoyCount ?? 0), hint: "Agenda del día · Ver detalle", tone: "gold", to: "/agenda" },
          { label: "Presupuestos aprobados", value: String(aprobados ?? 0), hint: "Aprobados y en ejecución · Ver detalle", tone: "gold", to: "/tratamientos" },
          { label: "Alergias críticas", value: String(alergias ?? 0), hint: "Requieren alerta · Ver detalle", tone: "red", to: "/pacientes" },
        ],
        porEspecialidad: (aggEsp?.rows || [])
          .filter((r) => r.especialidad)
          .map((r) => ({ especialidad: r.especialidad, total: r.count })),
        cie10: (aggCie?.rows || [])
          .filter((r) => r.diagnostico_descripcion)
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
          .map((r) => ({ codigo: "", descripcion: r.diagnostico_descripcion, total: r.count })),
        pipeline: (aggPipe?.rows || [])
          .filter((r) => r.etapa)
          .map((r) => ({ etapa: r.etapa, total: r.count, monto: r.sum_monto_total || 0 })),
        citas: (citasHoy?.items || []).map((c) => ({
          hora: c.hora_cita,
          paciente: c.paciente_nombre,
          especialidad: c.especialidad,
          medico: c.medico_nombre,
          estado: c.estado_cita,
          alerta: !!c.paciente_alergias,
        })),
      };
    }).then((resultado) => {
      if (activo) setDatos(resultado);
    });

    return () => {
      activo = false;
    };
  }, [especialidad, medico]);

  return (
    <div>
      <PageHeader
        eyebrow={
          ctx.esSpa
            ? `Panel Spa & Estética · ${centro?.nombre || ""}`
            : ctx.esNutricion
              ? `Panel Nutrición · ${centro?.nombre || ""}`
              : ctx.especialidadActiva
                ? `Panel ${ctx.especialidadActiva}`
                : "Panel ejecutivo clínico"
        }
        title={centro?.nombre || "Saluxen"}
        description={
          ctx.esSpa
            ? "KPIs en tiempo real de clientes, sesiones en cabina, agenda y paquetes."
            : ctx.esNutricion
              ? "KPIs en tiempo real de pacientes, evaluaciones, agenda y planes nutricionales."
              : "KPIs en tiempo real de pacientes, consultas, agenda y pipeline de presupuestos."
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <select className={selectClass} value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
          <option value="">Todas las especialidades</option>
          {especialidades.map((e) => <option key={e.id} value={e.nombre}>{e.nombre}</option>)}
        </select>
        <select className={selectClass} value={medico} onChange={(e) => setMedico(e.target.value)}>
          <option value="">Todos los médicos</option>
          {medicos.map((m) => <option key={m.id} value={m.nombre_completo}>{m.nombre_completo}</option>)}
        </select>
        {(especialidad || medico) && (
          <button
            onClick={() => { setEspecialidad(""); setMedico(""); }}
            className="text-[12px] font-medium text-muted-foreground underline-offset-4 hover:underline"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {!datos ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-[104px] animate-pulse rounded-2xl bg-secondary/60" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            {datos.kpis.map((k, i) => (
              <Link
                key={k.label}
                to={k.to || "/"}
                className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <KpiCard {...k} icon={ICONS[i]} />
              </Link>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ConsultasPorEspecialidad data={datos.porEspecialidad} />
            </div>
            <Cie10Frecuentes data={datos.cie10} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <PipelinePresupuestos data={datos.pipeline} />
            </div>
            <div>
              <CitasHoy data={datos.citas} />
              <Link to="/agenda" className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
                Ver agenda completa <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}