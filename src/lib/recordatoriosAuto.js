import { base44 } from "@/api/base44Client";
import { PLANTILLA_WHATSAPP_DEFAULT, fmtFechaLarga, renderPlantilla } from "@/lib/clinica";
import { limpiarTelefonoWa, obtenerEstadoWhatsApp } from "@/lib/whatsappSend";

export function googleCalendarUrl(cita, centroNombre = "Saluxen") {
  const fecha = String(cita?.fecha_cita || "").replace(/-/g, "");
  const hora = String(cita?.hora_cita || "09:00").replace(/:/g, "");
  if (!fecha) return "https://calendar.google.com/calendar/";
  const start = `${fecha}T${hora.padEnd(4, "0")}00`;
  const mins = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(2, 4)) + 30;
  const endH = String(Math.floor(mins / 60) % 24).padStart(2, "0");
  const endM = String(mins % 60).padStart(2, "0");
  const end = `${fecha}T${endH}${endM}00`;
  const title = `Cita: ${cita?.paciente_nombre || "Paciente"} (${cita?.especialidad || "Consulta"})`;
  const details = `Médico: ${cita?.medico_nombre || ""}\nTipo: ${cita?.tipo_atencion || "Consulta"}\nNotas: ${cita?.notas || ""}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(centroNombre)}`;
}

// Disparador automático: evalúa citas próximas a 48h y 24h y envía recordatorio vía API si está conectada.
export async function procesarRecordatoriosAutomaticos(citas = [], config = null, medicos = []) {
  if (!Array.isArray(citas) || citas.length === 0) return 0;
  const st = await obtenerEstadoWhatsApp();
  if (!st.conectado || !st.cfg) return 0;

  const ahora = Date.now();
  const plantilla = config?.plantilla_whatsapp || PLANTILLA_WHATSAPP_DEFAULT;
  let enviados = 0;

  for (const c of citas) {
    if (!c?.fecha_cita || !c?.paciente_telefono) continue;
    if (c.estado_cita === "Cancelada" || c.estado_cita === "Atendida") continue;

    const fechaHora = new Date(`${c.fecha_cita}T${c.hora_cita || "09:00"}:00`).getTime();
    if (Number.isNaN(fechaHora) || fechaHora <= ahora) continue;
    const horasFaltantes = (fechaHora - ahora) / 3600000;

    let campoMarca = "";
    let prefijo = "";
    if (horasFaltantes <= 24 && !c.recordatorio_24h_enviado) {
      campoMarca = "recordatorio_24h_enviado";
      prefijo = "⏰ Recordatorio 24h antes: ";
    } else if (horasFaltantes <= 48 && horasFaltantes > 24 && !c.recordatorio_48h_enviado) {
      campoMarca = "recordatorio_48h_enviado";
      prefijo = "📅 Recordatorio 48h antes: ";
    }
    if (!campoMarca) continue;

    const telDoc = medicos.find((m) => m.id === c.medico_id)?.telefono || config?.telefono || "";
    const mensaje =
      prefijo +
      renderPlantilla(plantilla, {
        PACIENTE: c.paciente_nombre,
        FECHA: fmtFechaLarga(c.fecha_cita),
        HORA: c.hora_cita,
        TIPO: c.tipo_atencion,
        ESPECIALIDAD: c.especialidad,
        MEDICO: c.medico_nombre,
        NOTAS: "",
        TEL_DOCTOR: telDoc,
      });

    const cleanTo = limpiarTelefonoWa(c.paciente_telefono);
    if (!cleanTo) continue;

    try {
      const body = st.cfg.bridge_url
        ? {
            action: "send_bridge",
            bridgeUrl: st.cfg.bridge_url,
            bridgeApiKey: st.cfg.bridge_key,
            instanceName: st.cfg.instance_name || "Saluxen",
            to: cleanTo,
            message: mensaje,
          }
        : {
            phoneNumberId: st.cfg.phone_id,
            accessToken: st.cfg.token,
            to: cleanTo,
            message: mensaje,
          };
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        await base44.entities.Cita.update(c.id, {
          [campoMarca]: true,
          recordatorio_enviado: true,
        }).catch(() => {});
        enviados++;
      }
    } catch {
      // Silencioso en segundo plano
    }
  }
  return enviados;
}
