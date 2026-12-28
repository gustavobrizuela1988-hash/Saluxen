import { base44 } from "@/api/base44Client";
import { toast } from "sonner";

export function limpiarTelefonoWa(tel) {
  let num = String(tel || "").replace(/[^\d]/g, "");
  if (num.startsWith("0") && num.length === 11) {
    num = "58" + num.slice(1);
  }
  return num;
}

export async function obtenerEstadoWhatsApp() {
  try {
    const p = await base44.entities.ConfiguracionWhatsApp.list({ limit: 1 });
    const cfg = (p?.items || [])[0];
    if (cfg?.bridge_url) return { conectado: true, modo: "Puente QR", cfg };
    if (cfg?.phone_id && cfg?.token && String(cfg.token).startsWith("EAA")) {
      return { conectado: true, modo: "Meta Cloud API", cfg };
    }
    return { conectado: false, modo: "WhatsApp Web", cfg: cfg || null };
  } catch {
    return { conectado: false, modo: "WhatsApp Web", cfg: null };
  }
}

export function abrirWhatsAppWeb(telefono, mensaje) {
  const num = limpiarTelefonoWa(telefono);
  if (!num) {
    toast.error("El contacto no tiene un número de teléfono válido.");
    return false;
  }
  const url = `https://wa.me/${num}?text=${encodeURIComponent(String(mensaje || ""))}`;
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}

export async function enviarWhatsAppReal({ telefono, mensaje, forzarWeb = false, templateName = "", languageCode = "en_US" }) {
  const cleanTo = limpiarTelefonoWa(telefono);
  if (!cleanTo) {
    toast.error("El contacto no tiene un número válido.");
    return { ok: false, canal: "ninguno" };
  }

  if (forzarWeb) {
    abrirWhatsAppWeb(cleanTo, mensaje);
    toast.success("Abriendo WhatsApp Web con el mensaje listo para enviar.");
    return { ok: true, canal: "web" };
  }

  const { cfg } = await obtenerEstadoWhatsApp();

  if (cfg?.bridge_url) {
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_bridge",
          bridgeUrl: cfg.bridge_url,
          bridgeApiKey: cfg.bridge_key,
          instanceName: cfg.instance_name || "Saluxen",
          to: cleanTo,
          message: mensaje,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || "Error en Puente QR. Se abrirá WhatsApp Web como respaldo.");
        abrirWhatsAppWeb(cleanTo, mensaje);
        return { ok: false, canal: "web_fallback", error: data?.error };
      }
      toast.success("Mensaje enviado por Puente QR.");
      return { ok: true, canal: "bridge", data };
    } catch (err) {
      toast.error(err?.message || "No se pudo conectar al Puente QR. Abriendo WhatsApp Web.");
      abrirWhatsAppWeb(cleanTo, mensaje);
      return { ok: false, canal: "web_fallback" };
    }
  }

  if (cfg?.phone_id && cfg?.token && String(cfg.token).startsWith("EAA")) {
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumberId: cfg.phone_id,
          accessToken: cfg.token,
          to: cleanTo,
          message: mensaje,
          ...(templateName ? { templateName, languageCode } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msgErr = data?.error || "Meta Cloud API rechazó el envío.";
        const hint = /allowed list|131030/i.test(msgErr)
          ? " (En modo Prueba de Meta debes agregar el número destino a la lista permitida o usar WhatsApp Web)."
          : /24 hour|131047/i.test(msgErr)
            ? " (Ventana de 24h cerrada: usa WhatsApp Web o plantilla aprobada)."
            : "";
        toast.error(`${msgErr}${hint} Abriendo WhatsApp Web…`, { duration: 6000 });
        abrirWhatsAppWeb(cleanTo, mensaje);
        return { ok: false, canal: "web_fallback", error: msgErr };
      }
      toast.success("Mensaje enviado por Meta WhatsApp Cloud API.");
      return { ok: true, canal: "meta", data };
    } catch (err) {
      toast.error(err?.message || "Error de red con Meta Cloud API. Abriendo WhatsApp Web.");
      abrirWhatsAppWeb(cleanTo, mensaje);
      return { ok: false, canal: "web_fallback" };
    }
  }

  abrirWhatsAppWeb(cleanTo, mensaje);
  toast.info("Sin API activa: abriendo WhatsApp Web para enviar el mensaje.");
  return { ok: true, canal: "web" };
}
