import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, History, Plus, Save, Sparkles, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { catalogo, invalidarCatalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { AREAS_SPA_CATALOGO, SERVICIOS_INICIALES_CATALOGO } from "@/lib/especialidades";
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

  const [areaSel, setAreaSel] = useState(AREAS_SPA_CATALOGO[0]);
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [manualNombre, setManualNombre] = useState("");
  const [manualPrecio, setManualPrecio] = useState("");
  const [procedimientosLista, setProcedimientosLista] = useState([]);

  const [form, setForm] = useState({
    paciente_id: pacienteId || "",
    medico_id: "",
    por_preferencia_cliente: false,
    fecha_consulta: toISODate(new Date()),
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
        (s) => s.activo !== false && /spa|est[eé]tica|facial|masoterap|drenaje|aparat|manicur|pedicur|pesta|ceja|micropig|depil|estética médica/i.test(`${s.especialidad} ${s.categoria}`)
      );
      const fallback = SERVICIOS_INICIALES_CATALOGO.filter((s) => s.especialidad === "Spa / Centro de Estética");
      const lista = srvSpa.length > 0 ? srvSpa : fallback;
      setServicios(lista);
      const primero = lista.find((s) => s.categoria === AREAS_SPA_CATALOGO[0]) || lista[0];
      if (primero && !consultaId) {
        setAreaSel(primero.categoria || AREAS_SPA_CATALOGO[0]);
      }
    })();
  }, [consultaId]);

  useEffect(() => {
    if (!consultaId) return;
    base44.entities.Consulta.get(consultaId).then((c) => {
      if (!c) return;
      const listaCargada =
        Array.isArray(c.procedimientos_lista) && c.procedimientos_lista.length > 0
          ? c.procedimientos_lista
          : c.procedimiento_realizado
            ? [{ nombre: c.procedimiento_realizado, area: c.area_procedimiento || "Spa", precio: Number(c.precio_procedimiento || 0) }]
            : [];
      setProcedimientosLista(listaCargada);
      setForm({
        paciente_id: c.paciente_id || "",
        medico_id: c.medico_id || "",
        por_preferencia_cliente: Boolean(c.por_preferencia_cliente),
        fecha_consulta: String(c.fecha_consulta || toISODate(new Date())).slice(0, 10),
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

  const areasDisponibles = useMemo(() => {
    const setA = new Set([...AREAS_SPA_CATALOGO, ...servicios.map((s) => s.categoria).filter(Boolean)]);
    return Array.from(setA);
  }, [servicios]);

  const procedimientosDeArea = useMemo(
    () => servicios.filter((s) => !areaSel || (s.categoria || "General") === areaSel),
    [servicios, areaSel]
  );

  const pacientesFiltrados = useMemo(() => {
    const t = busquedaCliente.trim().toLowerCase();
    if (!t) return pacientes;
    return pacientes.filter(
      (p) =>
        (p.nombre_completo || "").toLowerCase().includes(t) ||
        (p.cedula || "").toLowerCase().includes(t) ||
        (p.telefono || "").toLowerCase().includes(t)
    );
  }, [pacientes, busquedaCliente]);

  const toggleProcedimientoCard = (srv) => {
    setProcedimientosLista((prev) => {
      const idx = prev.findIndex((p) => p.nombre === srv.nombre);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      if (srv?.insumos) {
        setForm((f) => ({
          ...f,
          insumos_usados: [f.insumos_usados, srv.insumos].filter(Boolean).join(", "),
        }));
      }
      return [
        ...prev,
        {
          nombre: srv.nombre,
          area: srv.categoria || areaSel || "Spa",
          precio: Number(srv.precio || 0),
        },
      ];
    });
  };

  const agregarManual = () => {
    const nom = manualNombre.trim();
    if (!nom) return;
    setProcedimientosLista((prev) => {
      if (prev.some((p) => p.nombre.toLowerCase() === nom.toLowerCase())) return prev;
      return [...prev, { nombre: nom, area: areaSel || "Personalizado", precio: Number(manualPrecio || 0) }];
    });
    setManualNombre("");
    setManualPrecio("");
  };

  const cambiarPrecioItem = (idx, val) => {
    setProcedimientosLista((prev) =>
      prev.map((x, i) => (i === idx ? { ...x, precio: Number(val || 0) } : x))
    );
  };

  const quitarItem = (idx) => {
    setProcedimientosLista((prev) => prev.filter((_, i) => i !== idx));
  };

  const areasActivas = Array.from(new Set(procedimientosLista.map((p) => p.area).filter(Boolean)));

  const especialistasFiltrados = useMemo(() => {
    if (verTodosEspecialistas || areasActivas.length === 0) return medicos;
    const capacitados = medicos.filter(
      (m) =>
        Array.isArray(m.areas_capacitacion) &&
        m.areas_capacitacion.some((a) => areasActivas.some((ar) => ar.toLowerCase() === a.toLowerCase()))
    );
    return capacitados.length > 0 ? capacitados : medicos;
  }, [medicos, areasActivas, verTodosEspecialistas]);

  const totalSesion = procedimientosLista.reduce((s, p) => s + Number(p.precio || 0), 0);
  const numeroSesion = (sesionesPrevias?.length || 0) + 1;
  const paciente = pacientes.find((p) => p.id === form.paciente_id);

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.paciente_id) {
      setError("Seleccione un cliente.");
      return;
    }
    if (procedimientosLista.length === 0) {
      setError("Agrega al menos un procedimiento para registrar la sesión.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const medico = medicos.find((m) => m.id === form.medico_id);
      const idConsulta = await nextCode("Consulta", "id_consulta", "SES-");
      const nombresResumen = procedimientosLista.map((p) => p.nombre).join(" + ");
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
        tipo_atencion: nombresResumen,
        procedimiento_realizado: nombresResumen,
        area_procedimiento: areasActivas.join(", "),
        procedimientos_lista: procedimientosLista,
        por_preferencia_cliente: Boolean(form.por_preferencia_cliente),
        sesion_numero: numeroSesion,
        precio_procedimiento: totalSesion,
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
        if (totalSesion > 0) {
          await base44.entities.Movimiento.create(
            await conCentro({
              fecha: form.fecha_consulta,
              tipo: "Ingreso",
              categoria: "Procedimiento Spa",
              concepto: `${nombresResumen} (Sesión #${numeroSesion}) · ${paciente?.nombre_completo || ""}`,
              monto: totalSesion,
              paciente_nombre: paciente?.nombre_completo || "",
              medico_nombre: medico?.nombre_completo || "",
              referencia: idConsulta,
            })
          );
        }
        await registrarAuditoria("Sesión Spa", "Crear", `${nombresResumen} · ${paciente?.nombre_completo}`, creada?.id);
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
        title={consultaId ? "Editar sesión de Spa" : "Registrar sesión / procedimientos"}
        description="Elige uno o varios procedimientos (ej. Manicure + Pedicure + Cejas), especialista y precios editables."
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
          <section className="surface p-5 space-y-4">
            <h2 className="text-[14px] font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Cliente y Procedimientos (Selección múltiple)
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Cliente" className="sm:col-span-2">
                <div className="space-y-1.5">
                  <TextInput
                    placeholder="Buscar cliente por nombre, cédula o teléfono…"
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                  />
                  <Select value={form.paciente_id} onChange={set("paciente_id")}>
                    <option value="">Seleccione un cliente ({pacientesFiltrados.length})…</option>
                    {pacientesFiltrados.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre_completo} — {p.cedula}</option>
                    ))}
                  </Select>
                </div>
              </Field>
              {paciente?.alergias_criticas && (
                <div className="sm:col-span-2"><AlergiaBanner alergias={paciente.alergias_criticas} compact /></div>
              )}

              <div className="sm:col-span-2 space-y-2.5">
                <p className="field-label">1. Elige el área del Spa y haz clic en los procedimientos</p>
                <div className="flex flex-wrap gap-1.5">
                  {areasDisponibles.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setAreaSel(cat)}
                      className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all ${
                        areaSel === cat
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {procedimientosDeArea.map((s) => {
                    const seleccionado = procedimientosLista.some((p) => p.nombre === s.nombre);
                    return (
                      <button
                        key={s.nombre}
                        type="button"
                        onClick={() => toggleProcedimientoCard(s)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
                          seleccionado
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-card hover:bg-secondary/50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-foreground">{s.nombre}</p>
                          <p className="text-[10.5px] text-muted-foreground">
                            {s.duracion_min ? `${s.duracion_min} min` : areaSel}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[12px] font-bold ${seleccionado ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
                          ${money(s.precio)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border bg-secondary/20 p-2.5">
                  <TextInput
                    className="h-8 min-w-[180px] flex-1 text-[12px]"
                    placeholder="Otro procedimiento manual (opcional)…"
                    value={manualNombre}
                    onChange={(e) => setManualNombre(e.target.value)}
                  />
                  <TextInput
                    type="number"
                    step="0.01"
                    min="0"
                    className="h-8 w-24 text-[12px]"
                    placeholder="Precio $"
                    value={manualPrecio}
                    onChange={(e) => setManualPrecio(e.target.value)}
                  />
                  <Button type="button" variant="outline" onClick={agregarManual} className="h-8 px-3 text-[11.5px]">
                    <Plus className="h-3.5 w-3.5" /> Agregar
                  </Button>
                </div>
              </div>
            </div>

            {/* Ticket de procedimientos elegidos con precio editable */}
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="field-label text-primary">2. Resumen / Ticket de la sesión ({procedimientosLista.length})</p>
                <span className="font-heading text-[16px] font-bold text-primary">Total: ${money(totalSesion)}</span>
              </div>
              {procedimientosLista.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">Haz clic en uno o más procedimientos arriba para agregarlos al ticket.</p>
              ) : (
                <div className="space-y-1.5">
                  {procedimientosLista.map((item, idx) => (
                    <div key={item.nombre} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px]">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{item.nombre}</p>
                        <p className="text-[10.5px] text-muted-foreground">{item.area}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">Precio $</span>
                        <TextInput
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.precio}
                          onChange={(e) => cambiarPrecioItem(idx, e.target.value)}
                          className="h-8 w-24 text-right font-semibold"
                        />
                        <button type="button" onClick={() => quitarItem(idx)} className="text-muted-foreground hover:text-destructive" title="Quitar">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Especialista / Terapeuta (según área)">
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
                  {verTodosEspecialistas ? "Filtrar solo capacitados en estas áreas" : "Mostrar todo el equipo (por preferencia)"}
                </button>
              </Field>

              <Field label="Fecha de la sesión">
                <TextInput type="date" value={form.fecha_consulta} onChange={set("fecha_consulta")} />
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
                <TextInput value={form.zona_trabajada} onChange={set("zona_trabajada")} placeholder="Rostro / Manos y pies / Espalda" />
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
              <Field label="Insumos utilizados" className="sm:col-span-2">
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

        {/* Historial por sesión */}
        <div className="space-y-4">
          <section className="surface p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-[14px] font-semibold">
              <History className="h-4 w-4 text-primary" /> Historial de Sesiones ({sesionesPrevias.length})
            </h2>
            {!form.paciente_id ? (
              <p className="text-[12px] text-muted-foreground">Selecciona un cliente para ver su historial de sesiones.</p>
            ) : sesionesPrevias.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">Primera visita de este cliente.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {sesionesPrevias.map((s, idx) => (
                  <div key={s.id} className="rounded-xl border border-border bg-secondary/25 p-3 text-[11.5px] space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-primary">Sesión #{s.sesion_numero || sesionesPrevias.length - idx}</span>
                      <span className="text-muted-foreground flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" /> {fmtFecha(s.fecha_consulta)}
                      </span>
                    </div>
                    <p className="font-medium">{s.procedimiento_realizado || s.tipo_atencion}</p>
                    <p className="text-muted-foreground">Especialista: {s.medico_nombre || "—"}</p>
                    {s.precio_procedimiento > 0 && <p className="font-semibold text-emerald-700">${money(s.precio_procedimiento)}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] font-medium text-destructive">{error}</p>}

          <Button type="submit" disabled={guardando} className="w-full py-2.5">
            <Save className="h-4 w-4" /> {guardando ? "Guardando…" : `Guardar Sesión #${numeroSesion} ($${money(totalSesion)})`}
          </Button>
        </div>
      </div>
    </form>
  );
}
