import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarCheck2, CheckCircle2, Clock, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { callPublic } from "@/api/publicClient";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { porCentro } from "@/lib/areas";
import { toISODate } from "@/lib/clinica";
import { fechasDisponiblesMedico, formatearHora12, horasDisponiblesMedico, medicoTieneEspecialidad } from "@/lib/horarios";

export const Route = createFileRoute("/agendar/$centroId")({
  ssr: false,
  component: AgendarPublico,
});

function AgendarPublico() {
  const { centroId } = Route.useParams();
  const [centro, setCentro] = useState(null);
  const [especialidades, setEspecialidades] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [citasExistentes, setCitasExistentes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [confirmado, setConfirmado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [form, setForm] = useState({
    especialidad: "",
    medico_id: "",
    fecha_cita: toISODate(new Date()),
    hora_cita: "09:00",
    nombre_completo: "",
    cedula: "",
    telefono: "",
    correo: "",
    motivo: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await callPublic({ action: "agendar_info", centroId });
        const c = res?.centro || null;
        setCentro(c);
        const listMed = porCentro(res?.medicos || [], c, "especialidad_principal");
        const listEsp = porCentro(res?.especialidades || [], c, "nombre");
        setEspecialidades(listEsp);
        setMedicos(listMed);
        setCitasExistentes(res?.horarios_ocupados || []);
        const espInicial = listEsp[0]?.nombre || listMed[0]?.especialidad_principal || "";
        const medInicial = listMed.find((m) => medicoTieneEspecialidad(m, espInicial)) || listMed[0];
        setForm((f) => ({
          ...f,
          especialidad: espInicial,
          medico_id: medInicial?.id || "",
        }));
      } catch {
        setCentro(null);
      } finally {
        setCargando(false);
      }
    })();
  }, [centroId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const listaMedicos = useMemo(() => {
    if (!form.especialidad) return medicos;
    const filtrados = medicos.filter((m) => medicoTieneEspecialidad(m, form.especialidad));
    return filtrados;
  }, [medicos, form.especialidad]);

  const medicoSeleccionado = medicos.find((m) => m.id === form.medico_id) || null;
  const fechasDisp = useMemo(
    () => fechasDisponiblesMedico(medicoSeleccionado, 45, citasExistentes),
    [medicoSeleccionado, citasExistentes]
  );

  useEffect(() => {
    if (fechasDisp.length > 0 && !fechasDisp.some((f) => f.iso === form.fecha_cita)) {
      setForm((f) => ({ ...f, fecha_cita: fechasDisp[0].iso }));
    }
  }, [fechasDisp]);

  const { atiendeHoy, horas, diasAtencion, rangoDia } = useMemo(
    () => horasDisponiblesMedico(medicoSeleccionado, form.fecha_cita, citasExistentes),
    [medicoSeleccionado, form.fecha_cita, citasExistentes]
  );

  useEffect(() => {
    if (horas.length > 0 && !horas.includes(form.hora_cita)) {
      setForm((f) => ({ ...f, hora_cita: horas[0] }));
    }
  }, [horas]);

  const cambiarEspecialidad = (nuevaEsp) => {
    const filtrados = nuevaEsp ? medicos.filter((m) => medicoTieneEspecialidad(m, nuevaEsp)) : medicos;
    const primero = filtrados[0];
    setForm((f) => ({
      ...f,
      especialidad: nuevaEsp,
      medico_id: primero?.id || "",
    }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!atiendeHoy || horas.length === 0) {
      toast.error("El especialista seleccionado no atiende ese día. Elija otro día disponible.");
      return;
    }
    if (!form.nombre_completo.trim() || !form.cedula.trim() || !form.telefono.trim()) {
      toast.error("Complete su nombre, cédula y teléfono.");
      return;
    }
    const targetCentroId = centro?.id || centroId;
    setEnviando(true);
    try {
      const res = await callPublic({
        action: "agendar_crear",
        centroId: targetCentroId,
        especialidad: form.especialidad || medicoSeleccionado?.especialidad_principal || "Medicina General",
        medico_id: medicoSeleccionado?.id || "",
        fecha_cita: form.fecha_cita,
        hora_cita: form.hora_cita,
        nombre_completo: form.nombre_completo.trim(),
        cedula: form.cedula.trim(),
        telefono: form.telefono.trim(),
        correo: form.correo.trim(),
        motivo: form.motivo.trim(),
      });
      setConfirmado(res.cita);
    } catch (err) {
      toast.error(err?.message || "No se pudo agendar la cita.");
    } finally {
      setEnviando(false);
    }
  };

  if (cargando) {
    return <div className="grid min-h-screen place-items-center text-[13px] text-muted-foreground">Cargando agenda del centro…</div>;
  }

  if (!centro) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <div className="surface max-w-md p-8 text-center">
          <CalendarCheck2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Centro no encontrado</h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Verifica el enlace de agendamiento con tu clínica.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary">
            <Stethoscope className="h-3.5 w-3.5" /> Autoagendamiento 24/7
          </span>
          <h1 className="mt-2 font-heading text-2xl font-semibold">{centro.nombre}</h1>
          <p className="text-[12.5px] text-muted-foreground">{centro.ciudad || centro.tipo}</p>
        </div>

        {confirmado ? (
          <div className="surface space-y-3 p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="text-lg font-semibold">¡Cita agendada con éxito!</h2>
            <p className="text-[13px] text-muted-foreground">
              Te esperamos el <strong>{confirmado.fecha_cita}</strong> a las <strong>{confirmado.hora_cita}</strong> en{" "}
              <strong>{confirmado.especialidad}</strong> ({confirmado.medico_nombre}).
            </p>
          </div>
        ) : (
          <form onSubmit={enviar} className="surface space-y-3.5 p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Especialidad">
                <Select value={form.especialidad} onChange={(e) => cambiarEspecialidad(e.target.value)}>
                  <option value="">Todas las especialidades</option>
                  {especialidades.map((e) => <option key={e.id} value={e.nombre}>{e.nombre}</option>)}
                </Select>
              </Field>
              <Field label="Médico especialista">
                <Select value={form.medico_id} onChange={set("medico_id")}>
                  <option value="">Cualquier médico disponible</option>
                  {listaMedicos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre_completo}{m.especialidad_principal ? ` — ${m.especialidad_principal}` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Fecha disponible" hint={diasAtencion.length ? `Días de atención: ${diasAtencion.join(", ")}` : undefined}>
                <Select value={form.fecha_cita} onChange={set("fecha_cita")} required>
                  {fechasDisp.map((f) => (
                    <option key={f.iso} value={f.iso}>
                      {f.label} · {f.rango}
                      {f.cuposRestantes !== null ? ` (${f.cuposRestantes} cupos)` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={`Horario de atención${rangoDia ? ` (${rangoDia})` : ""}`}>
                {atiendeHoy && horas.length > 0 ? (
                  <Select value={form.hora_cita} onChange={set("hora_cita")}>
                    {horas.map((h) => (
                      <option key={h} value={h}>
                        {formatearHora12(h)}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-800">
                    Sin cupos disponibles en esta fecha. Elige otro día.
                  </div>
                )}
              </Field>
              <Field label="Nombre completo del paciente" className="sm:col-span-2">
                <TextInput value={form.nombre_completo} onChange={set("nombre_completo")} placeholder="María Fernanda Rojas" required />
              </Field>
              <Field label="Cédula de identidad">
                <TextInput value={form.cedula} onChange={set("cedula")} placeholder="V-18456321" required />
              </Field>
              <Field label="WhatsApp / Teléfono">
                <TextInput value={form.telefono} onChange={set("telefono")} placeholder="0414-1234567" required />
              </Field>
              <Field label="Correo electrónico (opcional)" className="sm:col-span-2">
                <TextInput type="email" value={form.correo} onChange={set("correo")} placeholder="correo@ejemplo.com" />
              </Field>
              <Field label="Motivo de consulta (opcional)" className="sm:col-span-2">
                <TextInput value={form.motivo} onChange={set("motivo")} placeholder="Control general / Vacunación" />
              </Field>
            </div>
            <Button type="submit" disabled={enviando || !atiendeHoy} className="w-full">
              <Clock className="h-4 w-4" /> {enviando ? "Confirmando…" : "Confirmar cita"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
