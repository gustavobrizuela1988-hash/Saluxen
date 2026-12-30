import { useEffect, useMemo, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { registrarAuditoria } from "@/lib/auditoria";
import { useAuth } from "@/lib/AuthContext";
import { puedeValidarBanderasRojas } from "@/lib/modulos";
import {
  asegurarReglasYProtocolos,
  crearRecursoPorDefectoSiVacio,
  evaluarContraindicaciones,
  hayColisionHorario,
} from "@/lib/seguridadClinica";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextArea, TextInput } from "@/components/forms/FormField";
import { money, toISODate } from "@/lib/clinica";

export default function CitaForm({ open, onOpenChange, pacientes, medicos, especialidades, fecha, onSaved, citaInicial = null }) {
  const { user } = useAuth();
  const puedeValidar = puedeValidarBanderasRojas(user);
  const [recursos, setRecursos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [reglas, setReglas] = useState([]);
  const [paquetesPac, setPaquetesPac] = useState([]);
  const [citasDia, setCitasDia] = useState([]);
  const [banderasMarcadas, setBanderasMarcadas] = useState([]);
  const [validacionMedica, setValidacionMedica] = useState(false);

  const [form, setForm] = useState({
    paciente_id: "",
    medico_id: "",
    especialidad: "",
    servicio_id: "",
    cabina_id: "",
    equipo_id: "",
    zona_humeda_id: "",
    paquete_cliente_id: "",
    fecha_cita: fecha || toISODate(new Date()),
    hora_cita: "08:00",
    duracion_total_min: "45",
    tipo_atencion: "Consulta",
    anticipo_pagado: "",
    circuito_notas: "",
    notas: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setValidacionMedica(false);
    setBanderasMarcadas([]);
    setForm((f) => ({
      ...f,
      fecha_cita: citaInicial?.fecha_cita || fecha || toISODate(new Date()),
      paciente_id: citaInicial?.paciente_id || "",
      medico_id: citaInicial?.medico_id || "",
      especialidad: citaInicial?.especialidad || "",
    }));
    (async () => {
      const f = await filtroCentro();
      const [recs, seg, srvPage] = await Promise.all([
        crearRecursoPorDefectoSiVacio(),
        asegurarReglasYProtocolos(),
        base44.entities.ServicioClinico.filter(f, { sort: "orden", limit: 200 }),
      ]);
      setRecursos(recs);
      setReglas(seg.reglas);
      setServicios((srvPage?.items || []).filter((s) => s.activo !== false));
    })();
  }, [open, fecha, citaInicial]);

  useEffect(() => {
    if (!open || !form.fecha_cita) return;
    filtroCentro().then((f) =>
      base44.entities.Cita.filter({ ...f, fecha_cita: form.fecha_cita }, { limit: 200 })
        .then((p) => setCitasDia(p?.items || []))
        .catch(() => setCitasDia([]))
    );
  }, [open, form.fecha_cita]);

  useEffect(() => {
    if (!form.paciente_id) {
      setPaquetesPac([]);
      return;
    }
    base44.entities.PaqueteCliente.filter({ paciente_id: form.paciente_id }, { limit: 50 })
      .then((p) => setPaquetesPac((p?.items || []).filter((x) => Number(x.sesiones_restantes || 0) > 0)))
      .catch(() => setPaquetesPac([]));
  }, [form.paciente_id]);

  const set = (k) => (e) => {
    const valor = e.target.value;
    setForm((f) => {
      const next = { ...f, [k]: valor };
      if (k === "medico_id") {
        const med = medicos.find((m) => m.id === valor);
        if (med && !f.especialidad) next.especialidad = med.especialidad_principal || "";
      }
      if (k === "servicio_id") {
        const srv = servicios.find((s) => s.id === valor);
        if (srv) {
          const total = Number(srv.prep_min || 0) + Number(srv.duracion_min || 30) + Number(srv.limpieza_min || 0);
          next.duracion_total_min = String(total || 45);
          if (!next.especialidad && srv.especialidad) next.especialidad = srv.especialidad;
        }
      }
      return next;
    });
  };

  const paciente = useMemo(() => pacientes.find((p) => p.id === form.paciente_id), [pacientes, form.paciente_id]);
  const semaforo = useMemo(
    () => evaluarContraindicaciones(paciente, reglas, banderasMarcadas),
    [paciente, reglas, banderasMarcadas]
  );

  const cabinas = recursos.filter((r) => r.tipo === "Cabina" || r.tipo === "Consultorio");
  const equipos = recursos.filter((r) => r.tipo === "Equipo");
  const zonasHumedas = recursos.filter((r) => r.tipo === "Zona húmeda");
  const srvSel = servicios.find((s) => s.id === form.servicio_id);
  const medicosCapacitados = useMemo(() => {
    if (!srvSel?.categoria) return medicos;
    const fil = medicos.filter(
      (m) =>
        Array.isArray(m.areas_capacitacion) &&
        m.areas_capacitacion.some((a) => a.toLowerCase() === String(srvSel.categoria).toLowerCase())
    );
    return fil.length > 0 ? fil : medicos;
  }, [medicos, srvSel?.categoria]);

  const guardar = async (e) => {
    e.preventDefault();
    setError("");
    const medico = medicos.find((m) => m.id === form.medico_id);
    if (!paciente) {
      setError("Seleccione el paciente.");
      return;
    }

    if (semaforo.bloqueado && !validacionMedica) {
      setError("Existen banderas rojas activas. Se requiere validación médica explícita para poder agendar.");
      return;
    }

    const colision = hayColisionHorario(citasDia, form);
    if (colision) {
      setError(colision);
      return;
    }

    if (form.zona_humeda_id) {
      const zh = zonasHumedas.find((z) => z.id === form.zona_humeda_id);
      const aforoMax = Number(zh?.aforo || 1);
      const ocupadosZh = citasDia.filter(
        (c) => c.zona_humeda_id === form.zona_humeda_id && c.hora_cita === form.hora_cita && c.estado_cita !== "Cancelada"
      ).length;
      if (ocupadosZh >= aforoMax) {
        setError(`La zona húmeda "${zh?.nombre}" alcanzó su aforo máximo (${aforoMax}) en ese horario.`);
        return;
      }
    }

    const paq = paquetesPac.find((x) => x.id === form.paquete_cliente_id);

    setSaving(true);
    try {
      const cab = cabinas.find((x) => x.id === form.cabina_id);
      const eq = equipos.find((x) => x.id === form.equipo_id);
      const zh = zonasHumedas.find((x) => x.id === form.zona_humeda_id);
      const creada = await base44.entities.Cita.create(
        await conCentro({
          paciente_id: paciente.id,
          paciente_nombre: paciente.nombre_completo,
          paciente_telefono: paciente.telefono || "",
          paciente_correo: paciente.correo || "",
          paciente_alergias: paciente.alergias_criticas || "",
          medico_id: form.medico_id,
          medico_nombre: medico?.nombre_completo || "",
          especialidad: form.especialidad,
          servicio_id: form.servicio_id,
          servicio_nombre: srvSel?.nombre || "",
          servicio_precio: Number(srvSel?.precio || 0),
          servicio_insumos: srvSel?.insumos || "",
          cabina_id: form.cabina_id,
          cabina_nombre: cab?.nombre || "",
          equipo_id: form.equipo_id,
          equipo_nombre: eq?.nombre || "",
          zona_humeda_id: form.zona_humeda_id,
          zona_humeda_nombre: zh?.nombre || "",
          paquete_cliente_id: form.paquete_cliente_id || "",
          paquete_sesion_texto: paq ? `Sesión ${(Number(paq.sesiones_consumidas || 0) + 1)} de ${paq.sesiones_totales}` : "",
          fecha_cita: form.fecha_cita,
          hora_cita: form.hora_cita,
          duracion_total_min: Number(form.duracion_total_min || 45),
          tipo_atencion: form.tipo_atencion,
          anticipo_pagado: Number(form.anticipo_pagado || 0),
          semaforo_color: semaforo.color,
          banderas_rojas: semaforo.rojas.map((r) => r.nombre),
          validacion_medica: semaforo.bloqueado
            ? { validado_por: user?.full_name || user?.email, fecha: new Date().toISOString() }
            : null,
          circuito_notas: form.circuito_notas,
          notas: form.notas,
          estado_cita: "Confirmada",
          recordatorio_enviado: false,
        })
      );
      await registrarAuditoria(
        "Cita",
        "Crear",
        `${paciente.nombre_completo} · ${form.fecha_cita} ${form.hora_cita}`,
        creada?.id
      );
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "No se pudo agendar la cita.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nueva cita multirrecurso</DialogTitle>
        </DialogHeader>
        <form onSubmit={guardar} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Paciente" className="sm:col-span-2">
              <Select value={form.paciente_id} onChange={set("paciente_id")}>
                <option value="">Seleccione…</option>
                {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nombre_completo} — {p.cedula}</option>)}
              </Select>
            </Field>

            <Field label="Especialidad">
              <Select value={form.especialidad} onChange={set("especialidad")}>
                <option value="">Seleccione…</option>
                {especialidades.filter((e) => e.activa !== false).map((e) => <option key={e.id} value={e.nombre}>{e.nombre}</option>)}
              </Select>
            </Field>
            <Field label="Profesional / Terapeuta / Médico">
              <Select value={form.medico_id} onChange={set("medico_id")}>
                <option value="">Seleccione…</option>
                {medicosCapacitados.map((m) => <option key={m.id} value={m.id}>{m.nombre_completo}</option>)}
              </Select>
            </Field>

            {servicios.length > 0 && (
              <Field label="Servicio del catálogo (calcula duración y precio)" className="sm:col-span-2">
                <Select value={form.servicio_id} onChange={set("servicio_id")}>
                  <option value="">Sin servicio específico / Consulta general</option>
                  {servicios
                    .filter((s) => !form.especialidad || s.especialidad === form.especialidad)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} ({Number(s.prep_min || 0) + Number(s.duracion_min || 0) + Number(s.limpieza_min || 0)} min · ${money(s.precio)})
                      </option>
                    ))}
                </Select>
              </Field>
            )}

            <Field label="Cabina / Consultorio">
              <Select value={form.cabina_id} onChange={set("cabina_id")}>
                <option value="">Sin asignar</option>
                {cabinas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
              </Select>
            </Field>
            <Field label="Equipo / Aparatología (opcional)">
              <Select value={form.equipo_id} onChange={set("equipo_id")}>
                <option value="">Ninguno</option>
                {equipos.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
              </Select>
            </Field>
            <Field label="Zona húmeda / Circuito (opcional)">
              <Select value={form.zona_humeda_id} onChange={set("zona_humeda_id")}>
                <option value="">Ninguna</option>
                {zonasHumedas.map((r) => <option key={r.id} value={r.id}>{r.nombre} (Aforo {r.aforo || 1})</option>)}
              </Select>
            </Field>
            <Field label="Duración total (prep+trat+limpieza min)">
              <TextInput type="number" min="15" value={form.duracion_total_min} onChange={set("duracion_total_min")} />
            </Field>

            <Field label="Fecha">
              <TextInput type="date" value={form.fecha_cita} onChange={set("fecha_cita")} />
            </Field>
            <Field label="Hora">
              <TextInput type="time" value={form.hora_cita} onChange={set("hora_cita")} />
            </Field>

            <Field label="Tipo de atención">
              <Select value={form.tipo_atencion} onChange={set("tipo_atencion")}>
                {["Consulta", "Control", "Procedimiento", "Cabina / Spa", "Circuito", "Emergencia"].map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Anticipo pagado ($)">
              <TextInput type="number" step="0.01" min="0" value={form.anticipo_pagado} onChange={set("anticipo_pagado")} placeholder="0.00" />
            </Field>

            {paquetesPac.length > 0 && (
              <Field label="Vincular a paquete de sesiones" className="sm:col-span-2">
                <Select value={form.paquete_cliente_id} onChange={set("paquete_cliente_id")}>
                  <option value="">No descontar de paquete</option>
                  {paquetesPac.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre_paquete} (quedan {p.sesiones_restantes} de {p.sesiones_totales})
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="Circuito / transiciones (opcional)" className="sm:col-span-2">
              <TextInput value={form.circuito_notas} onChange={set("circuito_notas")} placeholder="Ej. Sauna 20 min → Cold plunge 3 min → Masaje 60 min" />
            </Field>
          </div>

          {/* Semáforo de Contraindicaciones y Banderas Rojas */}
          {paciente && (
            <div className={`rounded-xl border p-3 text-[12px] space-y-2 ${
              semaforo.color === "rojo"
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : semaforo.color === "amarillo"
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900"
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  {semaforo.color === "verde" ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                  Semáforo clínico: {semaforo.color === "rojo" ? "BANDERA ROJA (Bloqueado)" : semaforo.color === "amarillo" ? "PRECAUCIÓN" : "APTO PARA AGENDAR"}
                </span>
              </div>
              {semaforo.rojas.map((r) => (
                <p key={r.id} className="text-[11.5px]">• <strong>{r.nombre}:</strong> {r.descripcion}</p>
              ))}
              {semaforo.amarillas.map((r) => (
                <p key={r.id} className="text-[11.5px]">• {r.nombre}: {r.descripcion}</p>
              ))}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {reglas.filter((r) => r.nivel === "roja" && r.activa !== false).map((r) => (
                  <label key={r.id} className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5 text-[11px] border border-rose-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={banderasMarcadas.includes(r.clave)}
                      onChange={() =>
                        setBanderasMarcadas((prev) =>
                          prev.includes(r.clave) ? prev.filter((x) => x !== r.clave) : [...prev, r.clave]
                        )
                      }
                    />
                    {r.nombre}
                  </label>
                ))}
              </div>

              {semaforo.bloqueado && (
                <div className="border-t border-rose-200 pt-2">
                  {puedeValidar ? (
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={validacionMedica} onChange={(e) => setValidacionMedica(e.target.checked)} />
                      Validar médicamente bajo mi responsabilidad ({user?.full_name || user?.email})
                    </label>
                  ) : (
                    <p className="font-semibold text-rose-800">
                      Solo personal médico autorizado puede desbloquear una bandera roja.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <Field label="Notas para el recordatorio">
            <TextArea rows={2} value={form.notas} onChange={set("notas")} />
          </Field>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] font-medium text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || (semaforo.bloqueado && !validacionMedica)}>
              {saving ? "Guardando…" : "Agendar cita"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
