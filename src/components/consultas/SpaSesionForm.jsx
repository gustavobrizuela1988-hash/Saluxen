import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, History, Save, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { catalogo, invalidarCatalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { SERVICIOS_INICIALES_CATALOGO } from "@/lib/especialidades";
import { registrarAuditoria } from "@/lib/auditoria";
import PageHeader from "@/components/PageHeader";
import AlergiaBanner from "@/components/AlergiaBanner";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";
import { fmtFecha, money, nextCode, toISODate } from "@/lib/clinica";

export default function SpaSesionForm({ consultaId = null, pacienteId = "" }) {
  const navigate = useNavigate();
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [sesionesPrevias, setSesionesPrevias] = useState([]);
  const [verTodosEspecialistas, setVerTodosEspecialistas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    paciente_id: pacienteId || "",
    procedimiento: "",
    area_procedimiento: "",
    medico_id: "",
    por_preferencia_cliente: false,
    fecha_consulta: toISODate(new Date()),
    precio_procedimiento: "",
    zona_trabajada: "",
    intensidad: "Media",
    parametros: "",
    insumos_usados: "",
    reacciones: "Sin reacciones adversas",
    indicaciones: "",
  });

  useEffect(() => {
    (async () => {
      const f = await filtroCentro();
      const [p, m, srvPage] = await Promise.all([
        catalogo.pacientes(),
        catalogo.medicos(),
        base44.entities.ServicioClinico.filter(f, { sort: "orden", limit: 300 }),
      ]);
      setPacientes(p || []);
      setMedicos(m || []);
      const srvSpa = (srvPage?.items || []).filter(
        (s) => s.activo !== false && /spa|est[eé]tica|facial|masoterap|drenaje|aparat|medspa/i.test(`${s.especialidad} ${s.categoria}`)
      );
      const fallback = SERVICIOS_INICIALES_CATALOGO.filter((s) => s.especialidad === "Spa / Centro de Estética");
      const lista = srvSpa.length > 0 ? srvSpa : fallback;
      setServicios(lista);
      if (lista[0] && !consultaId) {
        setForm((prev) => ({
          ...prev,
          procedimiento: prev.procedimiento || lista[0].nombre,
          area_procedimiento: prev.area_procedimiento || lista[0].categoria || "",
          precio_procedimiento: prev.precio_procedimiento || String(lista[0].precio ?? 40),
          insumos_usados: prev.insumos_usados || lista[0].insumos || "",
        }));
      }
    })();
  }, [consultaId]);

  useEffect(() => {
    if (!consultaId) return;
    base44.entities.Consulta.get(consultaId).then((c) => {
      if (!c) return;
      setForm({
        paciente_id: c.paciente_id || "",
        procedimiento: c.tipo_atencion || c.procedimiento_realizado || "",
        area_procedimiento: c.area_procedimiento || "",
        medico_id: c.medico_id || "",
        por_preferencia_cliente: Boolean(c.por_preferencia_cliente),
        fecha_consulta: String(c.fecha_consulta || toISODate(new Date())).slice(0, 10),
        precio_procedimiento: String(c.precio_procedimiento ?? ""),
        zona_trabajada: c.zona_trabajada || "",
        intensidad: c.intensidad || "Media",
        parametros: c.parametros || "",
        insumos_usados: c.insumos_usados || "",
        reacciones: c.reacciones || "Sin reacciones adversas",
        indicaciones: c.indicaciones || "",
      });
    });
  }, [consultaId]);

  useEffect(() => {
    if (!form.paciente_id) {
      setSesionesPrevias([]);
      return;
    }
    base44.entities.Consulta.filter({ paciente_id: form.paciente_id }, { sort: "-fecha_consulta", limit: 100 })
      .then((res) => setSesionesPrevias(res?.items || []))
      .catch(() => setSesionesPrevias([]));
  }, [form.paciente_id]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const seleccionarProcedimiento = (nombreProc) => {
    const srv = servicios.find((s) => s.nombre === nombreProc);
    setForm((f) => ({
      ...f,
      procedimiento: nombreProc,
      area_procedimiento: srv?.categoria || f.area_procedimiento,
      precio_procedimiento: srv ? String(srv.precio ?? 0) : f.precio_procedimiento,
      insumos_usados: srv?.insumos || f.insumos_usados,
    }));
  };

  const especialistasFiltrados = useMemo(() => {
    if (verTodosEspecialistas || !form.area_procedimiento) return medicos;
    const capacitados = medicos.filter(
      (m) =>
        Array.isArray(m.areas_capacitacion) &&
        m.areas_capacitacion.some((a) => a.toLowerCase() === form.area_procedimiento.toLowerCase())
    );
    return capacitados.length > 0 ? capacitados : medicos;
  }, [medicos, form.area_procedimiento, verTodosEspecialistas]);

  const historialProcedimiento = useMemo(() => {
    if (!form.procedimiento) return sesionesPrevias;
    return sesionesPrevias.filter(
      (s) => (s.tipo_atencion || s.procedimiento_realizado) === form.procedimiento
    );
  }, [sesionesPrevias, form.procedimiento]);

  const numeroSesion = (historialProcedimiento?.length || 0) + 1;
  const paciente = pacientes.find((p) => p.id === form.paciente_id);

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.paciente_id) {
      setError("Seleccione un cliente.");
      return;
    }
    if (!form.procedimiento.trim()) {
      setError("Seleccione o escriba el procedimiento de Spa.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const medico = medicos.find((m) => m.id === form.medico_id);
      const idConsulta = await nextCode("Consulta", "id_consulta", "SES-");
      const precio = Number(form.precio_procedimiento || 0);
      const payload = {
        id_consulta: idConsulta,
        paciente_id: form.paciente_id,
        paciente_nombre: paciente?.nombre_completo || "",
        paciente_cedula: paciente?.cedula || "",
        paciente_alergias: paciente?.alergias_criticas || "",
        fecha_consulta: form.fecha_consulta,
        medico_id: form.medico_id,
        medico_nombre: medico?.nombre_completo || "",
        especialidad: "Spa / Centro de Estética",
        tipo_atencion: form.procedimiento.trim(),
        procedimiento_realizado: form.procedimiento.trim(),
        area_procedimiento: form.area_procedimiento,
        por_preferencia_cliente: Boolean(form.por_preferencia_cliente),
        sesion_numero: numeroSesion,
        precio_procedimiento: precio,
        zona_trabajada: form.zona_trabajada,
        intensidad: form.intensidad,
        parametros: form.parametros,
        insumos_usados: form.insumos_usados,
        reacciones: form.reacciones,
        indicaciones: form.indicaciones,
        estado: "Finalizada",
      };

      if (consultaId) {
        await base44.entities.Consulta.update(consultaId, await conCentro(payload));
        toast.success("Sesión actualizada.");
      } else {
        const creada = await base44.entities.Consulta.create(await conCentro(payload));
        if (precio > 0) {
          await base44.entities.Movimiento.create(
            await conCentro({
              fecha: form.fecha_consulta,
              tipo: "Ingreso",
              categoria: "Procedimiento Spa",
              concepto: `${form.procedimiento} (Sesión #${numeroSesion}) · ${paciente?.nombre_completo || ""}`,
              monto: precio,
              paciente_nombre: paciente?.nombre_completo || "",
              medico_nombre: medico?.nombre_completo || "",
              referencia: idConsulta,
            })
          );
        }
        await registrarAuditoria("Sesión Spa", "Crear", `${form.procedimiento} · ${paciente?.nombre_completo}`, creada?.id);
        toast.success(`Sesión #${numeroSesion} registrada correctamente.`);
      }
      invalidarCatalogo();
      navigate({ to: "/consultas" });
    } catch (err) {
      setError(err?.message || "No se pudo guardar la sesión.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar}>
      <Link to="/consultas" className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Sesiones de Spa
      </Link>

      <PageHeader
        eyebrow="Spa / Centro de Estética"
        title={consultaId ? "Editar sesión de Spa" : "Registrar sesión / procedimiento"}
        description="Selecciona el procedimiento, especialista capacitado, precio editable y lleva el historial por sesión."
      >
        <Link
          to="/especialidades"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-semibold hover:bg-secondary"
        >
          <Tag className="h-3.5 w-3.5 text-primary" /> Editar precios y procedimientos
        </Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="surface p-5 space-y-3">
            <h2 className="text-[14px] font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Cliente, Procedimiento y Especialista
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Cliente" className="sm:col-span-2">
                <Select value={form.paciente_id} onChange={set("paciente_id")}>
                  <option value="">Seleccione un cliente…</option>
                  {pacientes.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre_completo} — {p.cedula}</option>
                  ))}
                </Select>
              </Field>
              {paciente?.alergias_criticas && (
                <div className="sm:col-span-2"><AlergiaBanner alergias={paciente.alergias_criticas} compact /></div>
              )}

              <Field label="1. Área de Spa">
                <Select
                  value={form.area_procedimiento}
                  onChange={(e) => {
                    const nuevaArea = e.target.value;
                    const deArea = servicios.filter((s) => (s.categoria || "General") === nuevaArea);
                    const primero = deArea[0];
                    setForm((f) => ({
                      ...f,
                      area_procedimiento: nuevaArea,
                      procedimiento: primero?.nombre || "",
                      precio_procedimiento: primero ? String(primero.precio ?? 0) : f.precio_procedimiento,
                      insumos_usados: primero?.insumos || "",
                    }));
                  }}
                >
                  <option value="">Todas las áreas</option>
                  {Array.from(new Set(servicios.map((s) => s.categoria || "General"))).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </Select>
              </Field>

              <Field label="2. Procedimiento a realizar">
                <Select value={form.procedimiento} onChange={(e) => seleccionarProcedimiento(e.target.value)}>
                  <option value="">Seleccione un procedimiento…</option>
                  {servicios
                    .filter((s) => !form.area_procedimiento || (s.categoria || "General") === form.area_procedimiento)
                    .map((s) => (
                      <option key={s.nombre} value={s.nombre}>
                        {s.nombre} (${money(s.precio)})
                      </option>
                    ))}
                </Select>
              </Field>

              <Field label="Especialista / Terapeuta (capacitado en el área)">
                <Select value={form.medico_id} onChange={set("medico_id")}>
                  <option value="">Seleccione especialista…</option>
                  {especialistasFiltrados.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre_completo}{m.areas_capacitacion?.length ? ` (${m.areas_capacitacion.slice(0, 2).join(", ")})` : ""}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => setVerTodosEspecialistas((v) => !v)}
                  className="mt-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  {verTodosEspecialistas ? "Filtrar solo capacitados en esta área" : "Mostrar todo el equipo (por preferencia)"}
                </button>
              </Field>

              <Field label="Fecha de la sesión">
                <TextInput type="date" value={form.fecha_consulta} onChange={set("fecha_consulta")} />
              </Field>

              <Field label="Precio del procedimiento ($ editable)">
                <TextInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.precio_procedimiento}
                  onChange={set("precio_procedimiento")}
                  placeholder="45.00"
                />
              </Field>

              <Field label="Número de sesión">
                <div className="flex h-[38px] items-center rounded-lg border border-dashed border-border bg-secondary/30 px-3 text-[13px] font-bold text-primary">
                  Sesión #{numeroSesion} {form.procedimiento ? `de ${form.procedimiento}` : ""}
                </div>
              </Field>

              <label className="sm:col-span-2 flex items-center gap-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={form.por_preferencia_cliente}
                  onChange={(e) => setForm((f) => ({ ...f, por_preferencia_cliente: e.target.checked }))}
                />
                Especialista elegido por preferencia directa del cliente
              </label>
            </div>
          </section>

          <section className="surface p-5 space-y-3">
            <h2 className="text-[14px] font-semibold">Detalles de Cabina y Sesión</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Zona trabajada">
                <TextInput value={form.zona_trabajada} onChange={set("zona_trabajada")} placeholder="Rostro / Abdomen / Espalda" />
              </Field>
              <Field label="Presión / Intensidad">
                <Select value={form.intensidad} onChange={set("intensidad")}>
                  <option>Suave</option>
                  <option>Media</option>
                  <option>Firme</option>
                  <option>Profunda</option>
                </Select>
              </Field>
              <Field label="Parámetros (potencia, temp., ácido, min)" className="sm:col-span-2">
                <TextInput value={form.parametros} onChange={set("parametros")} placeholder="Ej. Radiofrecuencia 42°C · 25 min" />
              </Field>
              <Field label="Productos / Insumos aplicados" className="sm:col-span-2">
                <TextInput value={form.insumos_usados} onChange={set("insumos_usados")} />
              </Field>
              <Field label="Reacciones observadas" className="sm:col-span-2">
                <TextInput value={form.reacciones} onChange={set("reacciones")} />
              </Field>
              <Field label="Recomendaciones post-sesión" className="sm:col-span-2">
                <TextArea rows={3} value={form.indicaciones} onChange={set("indicaciones")} placeholder="Hidratación, protector solar, próxima sesión…" />
              </Field>
            </div>
          </section>
        </div>

        {/* Historial por sesión de ese procedimiento */}
        <div className="space-y-4">
          <section className="surface p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-[14px] font-semibold">
              <History className="h-4 w-4 text-primary" /> Historial por Sesión
            </h2>
            {!form.paciente_id ? (
              <p className="text-[12px] text-muted-foreground">Selecciona un cliente para ver su historial de sesiones.</p>
            ) : historialProcedimiento.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                Primera sesión registrada para <strong>{form.procedimiento || "este procedimiento"}</strong>.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {historialProcedimiento.map((s, idx) => (
                  <div key={s.id} className="rounded-xl border border-border bg-secondary/25 p-3 text-[11.5px] space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-primary">Sesión #{s.sesion_numero || historialProcedimiento.length - idx}</span>
                      <span className="text-muted-foreground flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" /> {fmtFecha(s.fecha_consulta)}
                      </span>
                    </div>
                    <p className="font-medium">{s.procedimiento_realizado || s.tipo_atencion}</p>
                    <p className="text-muted-foreground">Especialista: {s.medico_nombre || "—"}</p>
                    {s.zona_trabajada && <p className="text-muted-foreground">Zona: {s.zona_trabajada} ({s.intensidad || "Media"})</p>}
                    {s.parametros && <p className="text-muted-foreground">Parámetros: {s.parametros}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] font-medium text-destructive">{error}</p>}

          <Button type="submit" disabled={guardando} className="w-full py-2.5">
            <Save className="h-4 w-4" /> {guardando ? "Guardando…" : `Guardar Sesión #${numeroSesion}`}
          </Button>
        </div>
      </div>
    </form>
  );
}
