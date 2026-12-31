import { perfilDe } from "@/lib/perfil";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CornerDownLeft, Save, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { catalogo, invalidarCatalogo } from "@/lib/catalogo";
import { conCentro } from "@/lib/centroActual";
import { registrarAuditoria } from "@/lib/auditoria";
import { insercionPendiente, limpiarInsercion } from "@/lib/insercionClinica";
import PageHeader from "@/components/PageHeader";
import AlergiaBanner from "@/components/AlergiaBanner";
import SignosVitales from "@/components/consultas/SignosVitales";
import DosisEnConsulta from "@/components/consultas/DosisEnConsulta";
import CamposEspecialidad from "@/components/consultas/CamposEspecialidad";
import EscalasEspecialidad from "@/components/consultas/EscalasEspecialidad";
import Cie10Picker from "@/components/consultas/Cie10Picker";
import ExamenesSolicitados from "@/components/consultas/ExamenesSolicitados";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";
import { calcIMC, edadDetalle, nextCode, parseCampos, toISODate } from "@/lib/clinica";
import { useAuth } from "@/lib/AuthContext";
import useCentroActivo from "@/hooks/useCentroActivo";
import { obtenerContextoPanel } from "@/lib/contextoEspecialidad";
import SpaSesionForm from "@/components/consultas/SpaSesionForm";
import { puedeEmitirOrdenes, puedePrescribir } from "@/lib/modulos";

const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const txt = (v) => (v === null || v === undefined ? "" : String(v));
const ESP_SIGNOS_OPCIONALES = /psicolog|psiquiatr|odontolog|podolog|oftalmolog|fisioterap|dermatolog|nutrici/i;

function vacio(pacienteId = "") {
  return {
    paciente_id: pacienteId,
    medico_id: "",
    especialidad: "",
    fecha_consulta: toISODate(new Date()),
    tipo_atencion: "Consulta",
    tension_arterial: "",
    frecuencia_cardiaca: "",
    frecuencia_respiratoria: "",
    temperatura: "",
    saturacion: "",
    peso_kg: "",
    talla_cm: "",
    motivo_consulta: "",
    examen_fisico: "",
    diagnostico_cie10: "",
    diagnostico_descripcion: "",
    diagnostico_secundario: "",
    plan_terapeutico: "",
    indicaciones: "",
    examenes_solicitados: "",
    dias_reposo: "",
    fecha_reposo_inicio: toISODate(new Date()),
    fum: "",
    formula_obstetrica: "",
    hallazgos_ecograficos: "",
    hallazgos_citologicos: "",
    pie_afectado: "Derecho",
    riesgo_podologico: "Bajo",
    hallazgos_ungueales: "",
    hallazgos_dermicos: "",
    hallazgos_biomecanicos: "",
    pieza_dental: "",
    diagnostico_periodontal: "",
    diagnostico_endodontico: "",
    procedimiento_realizado: "",
    perimetro_cefalico: "",
    percentil: "",
    estado_vacunacion: "",
    representante: "",
    campos_custom: {},
  };
}

function desdeConsulta(c, plantilla) {
  const campos_custom = {};
  plantilla.forEach((p) => {
    const linea = (c.campos_personalizados || []).find((l) => String(l).startsWith(`${p.etiqueta}:`));
    if (linea) campos_custom[p.clave] = String(linea).slice(p.etiqueta.length + 1).trim();
  });
  return {
    ...vacio(txt(c.paciente_id)),
    medico_id: txt(c.medico_id),
    especialidad: txt(c.especialidad),
    fecha_consulta: txt(c.fecha_consulta).slice(0, 10),
    tipo_atencion: c.tipo_atencion || "Consulta",
    tension_arterial: txt(c.tension_arterial),
    frecuencia_cardiaca: txt(c.frecuencia_cardiaca),
    frecuencia_respiratoria: txt(c.frecuencia_respiratoria),
    temperatura: txt(c.temperatura),
    saturacion: txt(c.saturacion),
    peso_kg: txt(c.peso_kg),
    talla_cm: txt(c.talla_cm),
    motivo_consulta: txt(c.motivo_consulta),
    examen_fisico: txt(c.examen_fisico),
    diagnostico_cie10: txt(c.diagnostico_cie10),
    diagnostico_descripcion: txt(c.diagnostico_descripcion),
    diagnostico_secundario: txt(c.diagnostico_secundario),
    plan_terapeutico: txt(c.plan_terapeutico),
    indicaciones: txt(c.indicaciones),
    examenes_solicitados: txt(c.examenes_solicitados),
    dias_reposo: txt(c.dias_reposo),
    fecha_reposo_inicio: txt(c.fecha_reposo_inicio).slice(0, 10) || toISODate(new Date()),
    fum: txt(c.fum).slice(0, 10),
    formula_obstetrica: txt(c.formula_obstetrica),
    hallazgos_ecograficos: txt(c.hallazgos_ecograficos),
    hallazgos_citologicos: txt(c.hallazgos_citologicos),
    pie_afectado: c.pie_afectado || "Derecho",
    riesgo_podologico: c.riesgo_podologico || "Bajo",
    hallazgos_ungueales: txt(c.hallazgos_ungueales),
    hallazgos_dermicos: txt(c.hallazgos_dermicos),
    hallazgos_biomecanicos: txt(c.hallazgos_biomecanicos),
    pieza_dental: txt(c.pieza_dental),
    diagnostico_periodontal: txt(c.diagnostico_periodontal),
    diagnostico_endodontico: txt(c.diagnostico_endodontico),
    procedimiento_realizado: txt(c.procedimiento_realizado),
    perimetro_cefalico: txt(c.perimetro_cefalico),
    percentil: txt(c.percentil),
    estado_vacunacion: txt(c.estado_vacunacion),
    representante: txt(c.representante),
    campos_custom,
  };
}

export default function ConsultaForm({ consultaId = null, pacienteId = "" }) {
  const { user } = useAuth();
  const { centro, cargando } = useCentroActivo();
  const ctx = obtenerContextoPanel({ user, centro });
  if (cargando) return <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />;
  if (ctx.esSpa) {
    return <SpaSesionForm consultaId={consultaId} pacienteId={pacienteId} />;
  }
  return <ConsultaClinicaForm consultaId={consultaId} pacienteId={pacienteId} />;
}

function ConsultaClinicaForm({ consultaId = null, pacienteId = "" }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const permitePrescribir = puedePrescribir(user);
  const permiteOrdenes = puedeEmitirOrdenes(user);
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [original, setOriginal] = useState(null);
  const [cargando, setCargando] = useState(Boolean(consultaId));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => vacio(pacienteId));
  const [pendiente, setPendiente] = useState(null);
  const [destino, setDestino] = useState("plan_terapeutico");
  const [escalasConsulta, setEscalasConsulta] = useState([]);
  const [forzarSignos, setForzarSignos] = useState(false);

  const signosOpcionales = ESP_SIGNOS_OPCIONALES.test(form.especialidad || "");
  const tieneAlgunSigno = Boolean(
    form.tension_arterial || form.frecuencia_cardiaca || form.temperatura || form.peso_kg || form.talla_cm || form.saturacion
  );
  const mostrarSignos = !signosOpcionales || forzarSignos || tieneAlgunSigno;

  useEffect(() => {
    setPendiente(insercionPendiente());
  }, []);

  useEffect(() => {
    let activo = true;
    (async () => {
      const [p, m, e] = await Promise.all([
        catalogo.pacientes(),
        catalogo.medicos(),
        catalogo.especialidades(),
      ]);
      if (!activo) return;
      const listaEsp = e || [];
      setPacientes(p);
      setMedicos(m);
      setEspecialidades(listaEsp);

      if (consultaId) {
        const c = await base44.entities.Consulta.get(consultaId);
        if (!activo) return;
        const esp = listaEsp.find((x) => x.nombre === c.especialidad);
        setOriginal(c);
        setForm(desdeConsulta(c, parseCampos(esp?.campos || [])));
      }
      setCargando(false);
    })();
    return () => {
      activo = false;
    };
  }, [consultaId]);

  const { centro } = useCentroActivo();
  const [precios, setPrecios] = useState({});
  useEffect(() => {
    setPrecios(centro?.precios_procedimientos?.[form.especialidad] || {});
  }, [centro?.id, form.especialidad]);
  const set = (k) => (e) => {
    const valor = e?.target ? e.target.value : e;
    setForm((f) => {
      const next = { ...f, [k]: valor };
      if (k === "medico_id") {
        const med = medicos.find((m) => m.id === valor);
        if (med) {
          next.medico_nombre = med.nombre_completo;
          next.medico_especialidad = med.especialidad_principal || "";
          next.medico_colegiatura = med.colegiatura_mpps || "";
          if (med.especialidad_principal) next.especialidad = med.especialidad_principal;
        }
      }
      return next;
    });
  };

  const paciente = pacientes.find((p) => p.id === form.paciente_id);
  const especialidadesDisponibles = useMemo(() => {
    const activas = especialidades.filter((e) => e.activa !== false);
    const med = medicos.find((m) => m.id === form.medico_id);
    if (!med) return activas;
    const propias = [med.especialidad_principal, ...(med.especialidades_secundarias || [])].filter(Boolean);
    const filtradas = activas.filter((e) => propias.includes(e.nombre));
    return filtradas.length ? filtradas : activas;
  }, [especialidades, medicos, form.medico_id]);

  const especialidadActual = especialidades.find((e) => e.nombre === form.especialidad);
  const plantilla = useMemo(() => parseCampos(especialidadActual?.campos || []), [especialidadActual]);

  const insertarCalculo = () => {
    if (!pendiente) return;
    setForm((f) => ({ ...f, [destino]: [f[destino], pendiente.texto].filter(Boolean).join("\n") }));
    limpiarInsercion();
    setPendiente(null);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.paciente_id || !form.especialidad) {
      setError("Seleccione el paciente y la especialidad de la consulta.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const medico = medicos.find((m) => m.id === form.medico_id);
      const edad = edadDetalle(paciente?.fecha_nacimiento);
      const idConsulta = original?.id_consulta || (await nextCode(base44.entities.Consulta, "id_consulta", "CON"));

      const campos = Object.entries(form.campos_custom || {})
        .filter(([, v]) => String(v || "").trim())
        .map(([clave, valor]) => {
          const def = plantilla.find((p) => p.clave === clave);
          return `${def?.etiqueta || clave}: ${valor}`;
        });

      const payload = {
        id_consulta: idConsulta,
        fecha_consulta: form.fecha_consulta,
        paciente_id: form.paciente_id,
        paciente_nombre: paciente?.nombre_completo || original?.paciente_nombre || "",
        paciente_cedula: paciente?.cedula || original?.paciente_cedula || "",
        paciente_edad: edad.texto,
        paciente_alergias: paciente?.alergias_criticas || "",
        medico_id: form.medico_id,
        medico_nombre: medico?.nombre_completo || "",
        medico_especialidad: medico?.especialidad_principal || form.especialidad,
        medico_colegiatura: medico?.colegiatura_mpps || "",
        especialidad: form.especialidad,
        tipo_atencion: form.tipo_atencion,
        tension_arterial: form.tension_arterial,
        frecuencia_cardiaca: num(form.frecuencia_cardiaca),
        frecuencia_respiratoria: num(form.frecuencia_respiratoria),
        temperatura: num(form.temperatura),
        saturacion: num(form.saturacion),
        peso_kg: num(form.peso_kg),
        talla_cm: num(form.talla_cm),
        imc: calcIMC(form.peso_kg, form.talla_cm),
        motivo_consulta: form.motivo_consulta,
        examen_fisico: form.examen_fisico,
        diagnostico_cie10: form.diagnostico_cie10,
        diagnostico_descripcion: form.diagnostico_descripcion,
        diagnostico_secundario: form.diagnostico_secundario,
        plan_terapeutico: form.plan_terapeutico,
        indicaciones: form.indicaciones,
        examenes_solicitados: form.examenes_solicitados,
        dias_reposo: num(form.dias_reposo),
        fecha_reposo_inicio: form.dias_reposo ? form.fecha_reposo_inicio : null,
        fum: form.fum || null,
        formula_obstetrica: form.formula_obstetrica,
        hallazgos_ecograficos: form.hallazgos_ecograficos,
        hallazgos_citologicos: form.hallazgos_citologicos,
        pie_afectado: form.pie_afectado,
        riesgo_podologico: form.riesgo_podologico,
        hallazgos_ungueales: form.hallazgos_ungueales,
        hallazgos_dermicos: form.hallazgos_dermicos,
        hallazgos_biomecanicos: form.hallazgos_biomecanicos,
        pieza_dental: form.pieza_dental,
        diagnostico_periodontal: form.diagnostico_periodontal,
        diagnostico_endodontico: form.diagnostico_endodontico,
        procedimiento_realizado: form.procedimiento_realizado,
        perimetro_cefalico: num(form.perimetro_cefalico),
        percentil: form.percentil,
        estado_vacunacion: form.estado_vacunacion,
        representante: form.representante,
        campos_personalizados: campos,
        plantilla_snapshot: original?.plantilla_snapshot || plantilla,
        escalas_aplicadas: escalasConsulta,
        estado: original?.estado || "Finalizada",
      };
      const elegidos = String(form.procedimiento_realizado || "").split(", ").filter(Boolean)
        .map((nombre) => ({ nombre, precio: Number(precios[nombre] || 0) }));
      const total = elegidos.reduce((t, x) => t + x.precio, 0);
      if (elegidos.length) Object.assign(payload, { procedimientos_lista: elegidos, precio_procedimiento: total });
      if (centro?.id && form.especialidad) {
        // Los precios quedan guardados y editables para la próxima consulta de este centro.
        await base44.entities.Centro.update(centro.id, {
          precios_procedimientos: { ...(centro.precios_procedimientos || {}), [form.especialidad]: precios },
        }).catch(() => {});
      }

      const datosOrden = {
        paciente_id: payload.paciente_id,
        paciente_nombre: payload.paciente_nombre,
        paciente_cedula: payload.paciente_cedula,
        paciente_alergias: payload.paciente_alergias,
        especialidad: payload.especialidad,
        medico_nombre: payload.medico_nombre,
        medico_especialidad: payload.medico_especialidad,
        diagnostico_cie10: payload.diagnostico_cie10,
        diagnostico_descripcion: payload.diagnostico_descripcion,
        plan_terapeutico: payload.plan_terapeutico,
        indicaciones: payload.indicaciones,
        examenes_solicitados: payload.examenes_solicitados,
        dias_reposo: payload.dias_reposo,
        fecha_consulta: payload.fecha_consulta,
      };

      if (consultaId) {
        await base44.entities.Consulta.update(consultaId, await conCentro(payload));
        const ordenes = await base44.entities.Orden.filter({ consulta_id: consultaId }, { limit: 1 });
        const orden = (ordenes?.items || [])[0];
        if (orden) await base44.entities.Orden.update(orden.id, datosOrden);
        else
          await base44.entities.Orden.create(
            await conCentro({ consulta_id: consultaId, id_consulta: idConsulta, ...datosOrden, estado: "Pendiente", documentos: [] })
          );
        for (const esc of escalasConsulta) {
          if (!esc._guardada) {
            await base44.entities.EscalaAplicada.create(
              await conCentro({
                ...esc,
                paciente_id: payload.paciente_id,
                paciente_nombre: payload.paciente_nombre,
                consulta_id: consultaId,
                id_consulta: idConsulta,
              })
            );
          }
        }
        await registrarAuditoria("Consulta", "Editar", `${idConsulta} · ${payload.paciente_nombre}`, consultaId);
        invalidarCatalogo();
        navigate({ to: "/consultas/$consultaId", params: { consultaId } });
      } else {
        const consulta = await base44.entities.Consulta.create(await conCentro(payload));
        await base44.entities.Orden.create(
          await conCentro({ consulta_id: consulta.id, id_consulta: idConsulta, ...datosOrden, estado: "Pendiente", documentos: [] })
        );
        for (const esc of escalasConsulta) {
          await base44.entities.EscalaAplicada.create(
            await conCentro({
              ...esc,
              paciente_id: payload.paciente_id,
              paciente_nombre: payload.paciente_nombre,
              consulta_id: consulta.id,
              id_consulta: idConsulta,
            })
          );
        }
        // Ingreso automático según la tarifa del centro (Ajustes > Tarifas).
        const cfg = await catalogo.configuracion();
        const tarifas = {
          Consulta: cfg?.tarifa_consulta,
          Control: cfg?.tarifa_control,
          Procedimiento: cfg?.tarifa_procedimiento,
          Emergencia: cfg?.tarifa_consulta,
        };
        const tarifa = total || Number(tarifas[form.tipo_atencion]) || 0;
        if (tarifa > 0) {
          await base44.entities.Movimiento.create(
            await conCentro({
              fecha: form.fecha_consulta,
              tipo: "Ingreso",
              categoria: "Consulta",
              concepto: `${form.tipo_atencion} · ${payload.paciente_nombre}`,
              monto: tarifa,
              estado_pago: "Pendiente",
              metodo_pago: "Pendiente",
              paciente_nombre: payload.paciente_nombre,
              medico_nombre: payload.medico_nombre,
              referencia: idConsulta,
            })
          );
        }
        await registrarAuditoria("Consulta", "Crear", `${idConsulta} · ${payload.paciente_nombre}`, consulta.id);
        invalidarCatalogo();
        navigate({ to: "/consultas/$consultaId", params: { consultaId: consulta.id } });
      }
    } catch (err) {
      setError(err?.message || "No se pudo guardar la consulta.");
    } finally {
      setGuardando(false);
    }
  };

  const volver = consultaId ? { to: "/consultas/$consultaId", params: { consultaId } } : { to: "/consultas" };

  if (cargando) return <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />;

  return (
    <form onSubmit={guardar}>
      <Link to={volver.to} params={volver.params} className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> {consultaId ? "Volver a la consulta" : "Consultas"}
      </Link>
      <PageHeader
        eyebrow={consultaId ? `Consulta ${original?.id_consulta || ""}` : "Nueva evolución"}
        title={consultaId ? "Editar consulta" : "Registrar consulta"}
        description="El formulario clínico se adapta a la especialidad seleccionada."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold">Paciente y profesional</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Paciente" className="sm:col-span-2">
                <Select value={form.paciente_id} onChange={set("paciente_id")}>
                  <option value="">Seleccione un paciente…</option>
                  {pacientes.map((p) => (
                    <option key={p.id} value={p.id}>{p.nombre_completo} — {p.cedula}</option>
                  ))}
                </Select>
              </Field>
              {paciente?.alergias_criticas && (
                <div className="sm:col-span-2"><AlergiaBanner alergias={paciente.alergias_criticas} compact /></div>
              )}
              <Field label="Médico tratante">
                <Select value={form.medico_id} onChange={set("medico_id")}>
                  <option value="">Seleccione…</option>
                  {medicos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre_completo} — {m.especialidad_principal || "sin especialidad"}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Especialidad de la consulta">
                <Select value={form.especialidad} onChange={set("especialidad")}>
                  <option value="">Seleccione…</option>
                  {especialidadesDisponibles.map((e) => (
                    <option key={e.id} value={e.nombre}>{e.nombre}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Fecha de consulta">
                <TextInput type="date" value={form.fecha_consulta} onChange={set("fecha_consulta")} />
              </Field>
              <Field label="Tipo de atención">
                <Select value={form.tipo_atencion} onChange={set("tipo_atencion")}>
                  {["Consulta", "Control", "Procedimiento", "Emergencia"].map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
            </div>
          </section>

          {perfilDe(form.especialidad).signos && (
          <section className="surface p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold">
                Signos vitales {signosOpcionales && <span className="text-[11px] font-normal text-muted-foreground">(opcional para {form.especialidad})</span>}
              </h2>
              {signosOpcionales && !tieneAlgunSigno && (
                <button
                  type="button"
                  onClick={() => setForzarSignos((v) => !v)}
                  className="text-[11.5px] font-semibold text-primary hover:underline"
                >
                  {mostrarSignos ? "Ocultar" : "+ Registrar signos vitales"}
                </button>
              )}
            </div>
            {mostrarSignos ? (
              <SignosVitales form={form} set={set} />
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No es obligatorio en {form.especialidad}. Pulsa "+ Registrar signos vitales" si deseas incluirlos.
              </p>
            )}
          </section>
          )}

          <section className="surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold">Clínica</h2>
            <div className="space-y-3">
              <Field label="Motivo de consulta">
                <TextArea rows={2} value={form.motivo_consulta} onChange={set("motivo_consulta")} />
              </Field>
              {perfilDe(form.especialidad).examen && (
              <Field label="Examen físico / evolución">
                <TextArea rows={4} value={form.examen_fisico} onChange={set("examen_fisico")} />
              </Field>
              )}
              {form.especialidad && (
                <Field label="Procedimientos y precios (USD)">
                  <div className="space-y-1.5">
                    {perfilDe(form.especialidad).procedimientos.map((p) => {
                      const lista = String(form.procedimiento_realizado || "").split(", ").filter(Boolean);
                      return (
                        <div key={p} className="flex items-center gap-2 text-[12px]">
                          <label className="flex flex-1 items-center gap-2">
                            <input
                              type="checkbox"
                              checked={lista.includes(p)}
                              onChange={() => setForm((f) => ({ ...f, procedimiento_realizado: (lista.includes(p) ? lista.filter((x) => x !== p) : [...lista, p]).join(", ") }))}
                            />
                            {p}
                          </label>
                          <input
                            type="number" min="0" step="0.01" placeholder="Precio" aria-label={`Precio de ${p}`}
                            className="w-24 rounded-lg border border-border bg-background px-2 py-1"
                            value={precios[p] ?? ""}
                            onChange={(e) => setPrecios((x) => ({ ...x, [p]: e.target.value }))}
                          />
                        </div>
                      );
                    })}
                    <p className="text-right text-[13px] font-semibold">
                      Total: ${String(form.procedimiento_realizado || "").split(", ").filter(Boolean).reduce((t, p) => t + Number(precios[p] || 0), 0).toFixed(2)}
                    </p>
                  </div>
                </Field>
              )}
              <CamposEspecialidad especialidad={form.especialidad} form={form} set={set} plantilla={plantilla} />
              <EscalasEspecialidad
                especialidad={form.especialidad}
                signos={{
                  tension_arterial: form.tension_arterial,
                  frecuencia_cardiaca: form.frecuencia_cardiaca,
                  peso: form.peso_kg,
                }}
                paciente={paciente}
                escalasConsulta={escalasConsulta}
                onChangeEscalas={setEscalasConsulta}
              />
            </div>
          </section>
        </div>

        <div className="space-y-4">
          {pendiente && (
            <section className="surface border-primary/40 p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-primary">
                Resultado de {pendiente.origen}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed">{pendiente.texto}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Select className="w-[180px]" value={destino} onChange={(e) => setDestino(e.target.value)}>
                  <option value="plan_terapeutico">Plan terapéutico</option>
                  <option value="indicaciones">Indicaciones</option>
                  <option value="examen_fisico">Evolución</option>
                </Select>
                <Button type="button" onClick={insertarCalculo}>
                  <CornerDownLeft className="h-3.5 w-3.5" /> Insertar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { limpiarInsercion(); setPendiente(null); }}
                >
                  <X className="h-3.5 w-3.5" /> Descartar
                </Button>
              </div>
            </section>
          )}

          <section className="surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold">{perfilDe(form.especialidad).cie10 ? "Diagnóstico CIE-10" : "Diagnóstico"}</h2>
            <div className="space-y-3">
              {!perfilDe(form.especialidad).cie10 ? (
                <Field label="Diagnóstico principal">
                  <TextInput value={form.diagnostico_descripcion} onChange={set("diagnostico_descripcion")} />
                </Field>
              ) : (
              <Cie10Picker
                value={form.diagnostico_cie10}
                descripcion={form.diagnostico_descripcion}
                onSelect={(c) => setForm((f) => ({ ...f, diagnostico_cie10: c.codigo, diagnostico_descripcion: c.descripcion }))}
              />
              )}
              <Field label="Diagnóstico secundario">
                <TextInput value={form.diagnostico_secundario} onChange={set("diagnostico_secundario")} />
              </Field>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold">
              {permitePrescribir ? "Plan y órdenes" : "Indicaciones y seguimiento de sesión"}
            </h2>
            {!permitePrescribir && (
              <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-900">
                Tu rol (<strong>{user?.cargo || "Terapeuta"}</strong>) no permite prescribir medicamentos ni emitir órdenes médicas o inyectables. Puedes registrar recomendaciones generales de sesión.
              </div>
            )}
            <div className="space-y-3">
              {permitePrescribir && /pediatr|neonat/i.test(form.especialidad || "") && (
                <DosisEnConsulta
                  key={form.paciente_id}
                  paciente={paciente}
                  peso={form.peso_kg}
                  talla={form.talla_cm}
                  onInsertar={(texto) =>
                    setForm((f) => ({ ...f, plan_terapeutico: [f.plan_terapeutico, texto].filter(Boolean).join("\n") }))
                  }
                />
              )}
              {permitePrescribir && (
                <Field label="Plan terapéutico (Rp.)">
                  <TextArea rows={5} value={form.plan_terapeutico} onChange={set("plan_terapeutico")} placeholder="1) …" />
                </Field>
              )}
              <Field label={permitePrescribir ? "Indicaciones (Ind.)" : "Recomendaciones y cuidados posteriores"}>
                <TextArea rows={3} value={form.indicaciones} onChange={set("indicaciones")} />
              </Field>
              {permiteOrdenes && perfilDe(form.especialidad).examenes !== "ninguno" && (
                <Field label="Exámenes solicitados" hint="Elija laboratorio o imágenes; se agregan a la orden y al documento.">
                  <ExamenesSolicitados
                    key={form.especialidad}
                    soloImagenes={perfilDe(form.especialidad).examenes === "imagenes"}
                    value={form.examenes_solicitados}
                    onChange={(v) => setForm((f) => ({ ...f, examenes_solicitados: v }))}
                  />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Días de reposo">
                  <TextInput type="number" value={form.dias_reposo} onChange={set("dias_reposo")} />
                </Field>
                <Field label="Inicio del reposo">
                  <TextInput type="date" value={form.fecha_reposo_inicio} onChange={set("fecha_reposo_inicio")} />
                </Field>
              </div>
            </div>
          </section>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] font-medium text-destructive">{error}</p>}

          <Button type="submit" disabled={guardando} className="w-full py-2.5">
            <Save className="h-3.5 w-3.5" /> {guardando ? "Guardando…" : consultaId ? "Guardar cambios" : "Guardar consulta"}
          </Button>
          <p className="text-center text-[11px] text-muted-foreground">
            {consultaId
              ? "Los cambios actualizan la consulta y su orden vinculada."
              : "Se crea la orden en Control de Farmacia y Órdenes vinculada a esta consulta."}
          </p>
        </div>
      </div>
    </form>
  );
}
