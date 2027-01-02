import { Pool } from "pg";
import { createHmac, timingSafeEqual } from "node:crypto";

let pool;
function getPool() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  if (!url) return null;
  if (!pool) pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 5 });
  return pool;
}

function verifyMetaSignature(req) {
  const secret = process.env.META_APP_SECRET;
  if (!secret) return false;
  const sigHeader = req.headers?.["x-hub-signature-256"] || "";
  if (!sigHeader.startsWith("sha256=")) return false;
  const raw = typeof req.rawBody === "string"
    ? req.rawBody
    : typeof req.body === "string"
      ? req.body
      : JSON.stringify(req.body || {});
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(sigHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  // Verificación de Webhook de Meta WhatsApp Cloud API
  if (req.method === "GET") {
    const mode = req.query?.["hub.mode"];
    const token = req.query?.["hub.verify_token"];
    const challenge = req.query?.["hub.challenge"];
    const esperado = process.env.META_WA_VERIFY_TOKEN;
    if (!esperado) return res.status(503).json({ error: "Verify token not configured" });
    if (mode === "subscribe" && token === esperado) {
      return res.status(200).send(String(challenge || ""));
    }
    return res.status(403).json({ error: "Verify token mismatch" });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!verifyMetaSignature(req)) {
    return res.status(403).json({ error: "Invalid signature" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const entries = body?.entry || [];
    const p = getPool();
    if (!p) return res.status(200).json({ ok: true, stored: 0 });

    const cfgRes = await p.query(`SELECT data FROM medicapp_records WHERE entity = 'Configuracion'`);
    const configs = cfgRes.rows.map((r) => r.data);

    let stored = 0;
    for (const entry of entries) {
      for (const change of entry?.changes || []) {
        const val = change?.value || {};
        const phoneNumberId = val?.metadata?.phone_number_id || "";
        const cfgMatch = phoneNumberId
          ? configs.find((c) => c.wa_phone_number_id === phoneNumberId)
          : null;
        if (!cfgMatch?.centro_id) continue;
        const centroId = cfgMatch.centro_id;

        const contacts = val?.contacts || [];
        for (const msg of val?.messages || []) {
          const from = String(msg?.from || "").replace(/[^\d]/g, "");
          const text = msg?.text?.body || msg?.button?.text || "[Multimedia]";
          const contactName = contacts.find((c) => c.wa_id === msg.from)?.profile?.name || `+${from}`;
          const hora = new Date().toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });

          const nuevoMsg = {
            id: msg.id || `wa_${Date.now()}`,
            tipo: "paciente",
            autor: contactName,
            texto: text,
            hora,
          };

          const { rows } = await p.query(
            `SELECT id, data FROM medicapp_records WHERE entity = 'ChatClinica' AND data->>'centro_id' = $1`,
            [centroId]
          );
          const match = rows.find((r) => String(r.data?.telefono || "").replace(/[^\d]/g, "").endsWith(from.slice(-9)));
          if (match) {
            const d = match.data;
            d.mensajes = [...(d.mensajes || []), nuevoMsg];
            d.ultimo_mensaje = text;
            d.ultimo_hora = "Ahora";
            d.no_leido = true;
            d.ventana_24h_expirada = false;
            await p.query(
              `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'ChatClinica' AND id = $1`,
              [match.id, JSON.stringify(d)]
            );
            stored++;
          } else {
            const newId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const nuevoChat = {
              id: newId,
              centro_id: centroId,
              paciente_nombre: contactName,
              telefono: `+${from}`,
              edad_peso: "Por completar",
              alergias: "",
              medico_asignado: "",
              asignado_a: "",
              estado_filtro: "por_confirmar",
              no_leido: true,
              ventana_24h_expirada: false,
              etiquetas: ["WhatsApp Entrante"],
              ultimo_mensaje: text,
              ultimo_hora: "Ahora",
              mensajes: [nuevoMsg],
              created_date: new Date().toISOString(),
            };
            await p.query(
              `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date) VALUES ('ChatClinica', $1, $2::jsonb, NOW(), NOW())`,
              [newId, JSON.stringify(nuevoChat)]
            );
            stored++;
          }
        }
      }
    }

    return res.status(200).json({ ok: true, stored });
  } catch {
    return res.status(500).json({ ok: false });
  }
}
