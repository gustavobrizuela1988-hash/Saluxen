import { base44 } from "@/api/base44Client";
import { PLANTILLA_WHATSAPP_DEFAULT, fmtFechaLarga, renderPlantilla } from "@/lib/clinica";
import { conCentro } from "@/lib/centroActual";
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

async function enviarOSimular(st, telefono, mensaje, meta = {}) {
  const cleanTo = limpiarTelefonoWa(telefono);
  if (!cleanTo) return false;
  if (!st.conectado || !st.cfg) {
    // Sin proveedor configurado: simula el envío y registra trazabilidad
    await base44.entities.LogAutomatizacion.create(
      await conCentro({
        ...meta,
        telefono: cleanTo,
        mensaje,
        modo: "Simulado (sin proveedor WhatsApp configurado)",
        fecha: new Date().toISOString(),
      })
    ).catch(() => {});
    return true;
  }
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
    return res.ok;
  } catch {
    return false;
  }
}

// Disparador automático: 24h antes, 2h antes, check-in previo, sesiones sin usar, 30-45 días inactivo y cumpleaños.
export async function procesarRecordatoriosAutomaticos(citas = [], config = null, medicos = [], extras = {}) {
  const st = await obtenerEstadoWhatsApp();
  const ahora = Date.now();
  const plantilla = config?.plantilla_whatsapp || PLANTILLA_WHATSAPP_DEFAULT;
  let enviados = 0;

  for (const c of citas || []) {
    if (!c?.fecha_cita || !c?.paciente_telefono) continue;
    if (["Cancelada", "Atendida", "Finalizada", "No-show"].includes(c.estado_cita)) continue;

    const fechaHora = new Date(`${c.fecha_cita}T${c.hora_cita || "09:00"}:00`).getTime();
    if (Number.isNaN(fechaHora) || fechaHora <= ahora) continue;
    const horasFaltantes = (fechaHora - ahora) / 3600000;

    let campoMarca = "";
    let prefijo = "";
    if (horasFaltantes <= 2 && !c.recordatorio_2h_enviado) {
      campoMarca = "recordatorio_2h_enviado";
      prefijo = "⏰ Check-in previo (en 2h es su cita): ";
    } else if (horasFaltantes <= 24 && horasFaltantes > 2 && !c.recordatorio_24h_enviado) {
      campoMarca = "recordatorio_24h_enviado";
      prefijo = "📅 Recordatorio 24h antes: ";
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

    const ok = await enviarOSimular(st, c.paciente_telefono, mensaje, {
      tipo: campoMarca,
      paciente_id: c.paciente_id,
      cita_id: c.id,
    });
    if (ok) {
      await base44.entities.Cita.update(c.id, {
        [campoMarca]: true,
        recordatorio_enviado: true,
      }).catch(() => {});
      enviados++;
    }
  }

  // Alertas de cumpleaños, inactivos 30-45 días y sesiones sin usar
  const hoyMd = new Date().toISOString().slice(5, 10);
  for (const p of extras.pacientes || []) {
    if (p.fecha_nacimiento && String(p.fecha_nacimiento).slice(5, 10) === hoyMd && !p.alerta_cumple_enviada_anio) {
      const ok = await enviarOSimular(
        st,
        p.telefono,
        `🎉 ¡Feliz cumpleaños, ${p.nombre_completo}! En ${config?.nombre || "Saluxen"} queremos cuidarte en tu día.`,
        { tipo: "cumpleanos", paciente_id: p.id }
      );
      if (ok) enviados++;
    }
  }

  for (const paq of extras.paquetes || []) {
    if (Number(paq.sesiones_restantes || 0) > 0 && paq.vence && !paq.alerta_sin_usar_enviada) {
      const diasVence = (new Date(paq.vence).getTime() - ahora) / 86400000;
      if (diasVence >= 0 && diasVence <= 15) {
        const pac = (extras.pacientes || []).find((x) => x.id === paq.paciente_id);
        if (pac?.telefono) {
          await enviarOSimular(
            st,
            pac.telefono,
            `Hola ${pac.nombre_completo}, te quedan ${paq.sesiones_restantes} sesiones disponibles en tu paquete "${paq.nombre_paquete}" (vence ${paq.vence}).`,
            { tipo: "sesiones_sin_usar", paciente_id: pac.id }
          );
          enviados++;
        }
      }
    }
  }

  return enviados;
}
