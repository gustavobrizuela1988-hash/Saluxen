import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Calendar, CheckCircle2, Clock, ExternalLink, MessageCircle, Search, Send, UserRound, Wifi, WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { filtroCentro } from "@/lib/centroActual";
import { enviarWhatsAppReal, obtenerEstadoWhatsApp } from "@/lib/whatsappSend";
import { fmtFecha, toISODate } from "@/lib/clinica";
import PageHeader from "@/components/PageHeader";
import { Button, TextArea, TextInput } from "@/components/forms/FormField";
import { cn } from "@/lib/utils";

const PLANTILLAS_SPA = [
  {
    id: "confirmacion",
    titulo: "Confirmación de cita",
    texto: (item, nombreSpa) =>
      `Hola ${item.nombre}, te confirmamos tu cita en ${nombreSpa} el ${item.fecha ? fmtFecha(item.fecha) : "la fecha acordada"}${item.hora ? ` a las ${item.hora}` : ""}${item.servicio ? ` (${item.servicio})` : ""}. ¡Te esperamos!`,
  },
  {
    id: "recordatorio_24h",
    titulo: "Recordatorio previo",
    texto: (item, nombreSpa) =>
      `Hola ${item.nombre}, te recordamos tu cita en ${nombreSpa} para el ${item.fecha ? fmtFecha(item.fecha) : "próximo turno"}${item.hora ? ` a las ${item.hora}` : ""}. Por favor confírmanos tu asistencia por este medio.`,
  },
  {
    id: "ubicacion",
    titulo: "Ubicación e indicaciones",
    texto: (item, nombreSpa) =>
      `Hola ${item.nombre}, te esperamos en ${nombreSpa}. Recuerda llegar 10 minutos antes de tu cita${item.hora ? ` (${item.hora})` : ""}. Si necesitas reprogramar, escríbenos por aquí.`,
  },
];

export default function SpaRecordatoriosWhatsApp({ centro }) {
  const [citas, setCitas] = useState([]);
  const [pacientes, setPacientes] = useState([]);
  const [filtro, setFiltro] = useState("proximas");
  const [q, setQ] = useState("");
  const [activoKey, setActivoKey] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const [conectado, setConectado] = useState(false);
  const [modoWa, setModoWa] = useState("WhatsApp Web");
  const [cargando, setCargando] = useState(true);
  const hoy = toISODate(new Date());
  const nombreSpa = centro?.nombre || "nuestro Spa";

  useEffect(() => {
    obtenerEstadoWhatsApp().then((st) => {
      setConectado(st.conectado);
      setModoWa(st.modo);
    });
  }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const f = await filtroCentro();
      const [cRes, pRes] = await Promise.all([
        base44.entities.Cita.filter(f, { sort: "fecha", limit: 300 }).catch(() => ({ items: [] })),
        base44.entities.Paciente.filter(f, { sort: "nombre_completo", limit: 300 }).catch(() => ({ items: [] })),
      ]);
      setCitas(cRes?.items || []);
      setPacientes(pRes?.items || []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [centro?.id]);

  const itemsLista = useMemo(() => {
    const pacPorId = new Map(pacientes.map((p) => [p.id, p]));
    const citasMapped = citas.map((c) => {
      const p = pacPorId.get(c.paciente_id);
      return {
        key: `cita:${c.id}`,
        tipo: "cita",
        citaId: c.id,
        pacienteId: c.paciente_id || p?.id || "",
        nombre: c.paciente_nombre || p?.nombre_completo || "Cliente",
        telefono: c.paciente_telefono || p?.telefono || "",
        fecha: String(c.fecha || "").slice(0, 10),
        hora: c.hora || "",
        servicio: c.motivo || c.especialidad || "Sesión Spa",
        especialista: c.medico_nombre || "",
        estado: c.estado || "Pendiente",
        recordatorioEnviado: Boolean(c.recordatorio_enviado),
      };
    });

    if (filtro === "clientes") {
      return pacientes.map((p) => ({
        key: `pac:${p.id}`,
        tipo: "cliente",
        pacienteId: p.id,
        nombre: p.nombre_completo,
        telefono: p.telefono || "",
        fecha: "",
        hora: "",
        servicio: "Cliente registrado",
        especialista: "",
        estado: "Registrado",
        recordatorioEnviado: false,
      }));
    }

    return citasMapped.filter((item) => {
      if (filtro === "hoy") return item.fecha === hoy;
      if (filtro === "proximas") return !item.fecha || item.fecha >= hoy;
      if (filtro === "por_confirmar") return item.estado === "Pendiente";
      return true;
    });
  }, [citas, pacientes, filtro, hoy]);

  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return itemsLista;
    return itemsLista.filter((it) =>
      [it.nombre, it.telefono, it.servicio, it.especialista].some((v) =>
        String(v || "").toLowerCase().includes(t)
      )
    );
  }, [itemsLista, q]);

  const activo = filtrados.find((it) => it.key === activoKey) || filtrados[0] || null;

  useEffect(() => {
    if (!activo) {
      setMensaje("");
      return;
    }
    setMensaje(PLANTILLAS_SPA[0].texto(activo, nombreSpa));
  }, [activo?.key]);

  const limpiarTel = (tel) => String(tel || "").replace(/[^\d]/g, "");

  const abrirWhatsAppWeb = async (item, textoEnviar) => {
    const num = limpiarTel(item.telefono);
    if (!num) {
      toast.error("Este cliente no tiene un teléfono registrado.");
      return;
    }
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(textoEnviar)}`, "_blank", "noopener");
    if (item.citaId) {
      await base44.entities.Cita.update(item.citaId, { recordatorio_enviado: true }).catch(() => {});
      cargar();
    }
    toast.success(`Abriendo WhatsApp Web para ${item.nombre}.`);
  };

  const enviarRecordatorio = async () => {
    if (!activo || !mensaje.trim()) return;
    if (!activo.telefono) {
      toast.error("Este cliente no tiene teléfono registrado.");
      return;
    }
    if (conectado) {
      const res = await enviarWhatsAppReal({ telefono: activo.telefono, mensaje: mensaje.trim() });
      if (res?.ok) {
        if (activo.citaId) {
          await base44.entities.Cita.update(activo.citaId, { recordatorio_enviado: true }).catch(() => {});
          cargar();
        }
        toast.success(`Recordatorio enviado a ${activo.nombre}.`);
        return;
      }
    }
    await abrirWhatsAppWeb(activo, mensaje.trim());
  };

  const confirmarCita = async (item) => {
    if (!item?.citaId) return;
    await base44.entities.Cita.update(item.citaId, { estado: "Confirmada" });
    toast.success(`Cita de ${item.nombre} confirmada.`);
    cargar();
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Recordatorios de citas · ${centro?.nombre || "Spa"}`}
        title="Recordatorios por WhatsApp"
        description="Envía recordatorios de citas agendadas (web, portal o teléfono) directamente a tus clientes registrados."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/agenda"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[12px] font-semibold hover:bg-secondary"
          >
            <Calendar className="h-3.5 w-3.5 text-primary" /> Ver Agenda
          </Link>
          <Link
            to="/ajustes"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
              conectado
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                : "border-primary/30 bg-primary/10 text-primary"
            )}
          >
            {conectado ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {conectado ? `Conectado (${modoWa})` : "WhatsApp Web (directo)"}
          </Link>
        </div>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Lista de citas y clientes reales */}
        <div className="surface flex h-[580px] flex-col overflow-hidden">
          <div className="space-y-2 border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <TextInput
                className="h-8 pl-8 text-[12px]"
                placeholder="Buscar cliente, teléfono o servicio…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[
                { id: "proximas", label: "Próximas citas" },
                { id: "hoy", label: "Hoy" },
                { id: "por_confirmar", label: "Por confirmar" },
                { id: "todas", label: "Todas" },
                { id: "clientes", label: "Clientes" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltro(f.id)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-all",
                    filtro === f.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {cargando ? (
            <div className="p-4 text-[12px] text-muted-foreground">Cargando citas y clientes…</div>
          ) : filtrados.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <MessageCircle className="h-7 w-7 text-muted-foreground/40" />
              <p className="text-[13px] font-semibold">Sin citas en este filtro</p>
              <p className="text-[11.5px] text-muted-foreground">
                Cuando un cliente agende por web, portal o teléfono, aparecerá aquí para enviarle su recordatorio.
              </p>
              <Link to="/agenda" className="text-[12px] font-semibold text-primary hover:underline">
                Ir a Agenda & Cabinas →
              </Link>
            </div>
          ) : (
            <ul className="flex-1 divide-y divide-border/70 overflow-y-auto">
              {filtrados.map((it) => (
                <li key={it.key}>
                  <button
                    type="button"
                    onClick={() => setActivoKey(it.key)}
                    className={cn(
                      "w-full px-3.5 py-3 text-left transition-colors hover:bg-secondary/40",
                      activo?.key === it.key && "bg-primary/8"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-foreground">{it.nombre}</span>
                      {it.fecha && (
                        <span className="shrink-0 text-[10.5px] font-medium text-primary">
                          {fmtFecha(it.fecha)} {it.hora}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {it.telefono || "Sin teléfono"} · {it.servicio}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        it.estado === "Confirmada" ? "bg-emerald-500/15 text-emerald-700" : "bg-secondary text-muted-foreground"
                      )}>
                        {it.estado}
                      </span>
                      {it.recordatorioEnviado && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Recordatorio enviado ✓
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Panel de Recordatorio */}
        <div className="surface flex h-[580px] flex-col justify-between p-5">
          {!activo ? (
            <div className="grid flex-1 place-items-center text-center text-[13px] text-muted-foreground">
              <div>
                <MessageCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                <p>Selecciona una cita o cliente registrado para enviar su recordatorio por WhatsApp.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-foreground">{activo.nombre}</h2>
                    <p className="text-[12px] text-muted-foreground">
                      WhatsApp: <strong className="text-foreground">{activo.telefono || "Sin teléfono registrado"}</strong>
                    </p>
                    {activo.fecha && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-primary font-medium">
                        <Clock className="h-3.5 w-3.5" />
                        Cita: {fmtFecha(activo.fecha)} {activo.hora ? `· ${activo.hora}` : ""} — {activo.servicio}
                        {activo.especialista ? ` (${activo.especialista})` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activo.pacienteId && (
                      <Link
                        to="/pacientes/$pacienteId"
                        params={{ pacienteId: activo.pacienteId }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11.5px] font-semibold hover:bg-secondary"
                      >
                        <UserRound className="h-3.5 w-3.5 text-primary" /> Ficha 360°
                      </Link>
                    )}
                    {activo.citaId && activo.estado !== "Confirmada" && (
                      <Button type="button" variant="outline" onClick={() => confirmarCita(activo)} className="h-8 px-2.5 text-[11.5px]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Confirmar cita
                      </Button>
                    )}
                  </div>
                </div>

                <div>
                  <p className="field-label mb-2">Plantillas rápidas de recordatorio</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PLANTILLAS_SPA.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => setMensaje(pl.texto(activo, nombreSpa))}
                        className="rounded-full border border-border bg-secondary/50 px-3 py-1 text-[11.5px] font-semibold text-foreground hover:bg-secondary"
                      >
                        {pl.titulo}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="field-label mb-1.5">Mensaje para el cliente</p>
                  <TextArea
                    rows={6}
                    value={mensaje}
                    onChange={(e) => setMensaje(e.target.value)}
                    placeholder="Escribe el recordatorio para el cliente…"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => abrirWhatsAppWeb(activo, mensaje.trim())}
                  disabled={!activo.telefono || !mensaje.trim()}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Abrir WhatsApp Web
                </Button>
                <Button
                  type="button"
                  onClick={enviarRecordatorio}
                  disabled={!activo.telefono || !mensaje.trim()}
                >
                  <Send className="h-3.5 w-3.5" /> {conectado ? "Enviar por WhatsApp" : "Enviar vía WhatsApp Web"}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
