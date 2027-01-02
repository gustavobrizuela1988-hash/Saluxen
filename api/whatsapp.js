import { getSessionFromRequest } from "./_auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: "Sesión requerida para enviar mensajes." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { to, message, templateName, languageCode = "es" } = body;

    // Solo usar credenciales de entorno del servidor (nunca tokens enviados por el navegador)
    const finalPhoneId = String(process.env.META_WA_PHONE_NUMBER_ID || "").trim();
    const finalToken = String(process.env.META_WA_ACCESS_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || "").trim();

    if (!finalPhoneId || !finalToken) {
      return res.status(503).json({
        error: "WhatsApp Cloud API no está configurado en el servidor.",
      });
    }

    const cleanTo = String(to || "").replace(/[^\d]/g, "");
    if (!cleanTo) {
      return res.status(400).json({ error: "Número de teléfono destino inválido." });
    }

    const payload = templateName
      ? {
          messaging_product: "whatsapp",
          to: cleanTo,
          type: "template",
          template: { name: templateName, language: { code: languageCode } },
        }
      : {
          messaging_product: "whatsapp",
          to: cleanTo,
          type: "text",
          text: { preview_url: false, body: String(message || "Mensaje desde Saluxen") },
        };

    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(finalPhoneId)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${finalToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok) {
      return res.status(metaRes.status).json({
        error: data?.error?.message || "Error al enviar mediante Meta WhatsApp Cloud API",
      });
    }

    return res.status(200).json({ ok: true, data });
  } catch {
    return res.status(500).json({ error: "Error interno enviando WhatsApp." });
  }
}
