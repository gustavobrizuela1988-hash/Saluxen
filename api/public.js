import { Pool } from "pg";
import { randomUUID } from "node:crypto";

let pool = null;
function getPool() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    "";
  if (!url) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

async function readAll(p, entity) {
  const { rows } = await p.query(`SELECT data FROM medicapp_records WHERE entity = $1 ORDER BY created_date ASC`, [entity]);
  return rows.map((r) => r.data);
}

async function readById(p, entity, id) {
  const { rows } = await p.query(
    `SELECT data FROM medicapp_records WHERE entity = $1 AND id = $2 LIMIT 1`,
    [entity, String(id)]
  );
  return rows[0]?.data ?? null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const p = getPool();
  if (!p) {
    return res.status(503).json({ error: "Servicio no disponible." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { action } = body;

    if (action === "tema_plataforma") {
      const [cfg] = await readAll(p, "ConfiguracionSaas");
      return res.status(200).json({ tema: cfg?.tema || "" });
    }

    if (action === "agendar_info") {
      const targetCentroId = body.centroId ? String(body.centroId) : "";
      const [centros, esps, meds, citas] = await Promise.all([
        readAll(p, "Centro"),
        readAll(p, "Especialidad"),
        readAll(p, "Medico"),
        readAll(p, "Cita"),
      ]);
      const activos = centros
        .filter((c) => c.estado !== "Suspendido")
        .map((c) => ({ id: c.id, nombre: c.nombre, modulo: c.modulo, estado: c.estado, ciudad: c.ciudad || "" }));

      const cid = targetCentroId || activos[0]?.id || "";
      const centroSel = activos.find((c) => c.id === cid) || null;
      const hoy = new Date().toISOString().slice(0, 10);

      const especialidades = esps
        .filter((e) => e.centro_id === cid && e.activa !== false)
        .sort((a, b) => (a.orden || 0) - (b.orden || 0))
        .map((e) => ({ id: e.id, nombre: e.nombre, orden: e.orden }));

      const medicos = meds
        .filter((m) => m.centro_id === cid && m.activo !== false)
        .map((m) => ({
          id: m.id,
          nombre_completo: m.nombre_completo,
          especialidad_principal: m.especialidad_principal || "",
          especialidades_secundarias: m.especialidades_secundarias || "",
          horarios_atencion: m.horarios_atencion || [],
          max_pacientes_dia: m.max_pacientes_dia || 15,
        }));

      // Solo horarios ocupados, sin datos personales de pacientes
      const horarios_ocupados = citas
        .filter((c) => c.centro_id === cid && String(c.fecha_cita || "") >= hoy && c.estado_cita !== "Cancelada")
        .map((c) => ({
          medico_id: c.medico_id || "",
          fecha_cita: c.fecha_cita,
          hora_cita: c.hora_cita,
          estado_cita: c.estado_cita,
        }));

      return res.status(200).json({ centros: activos, centro: centroSel, especialidades, medicos, horarios_ocupados });
    }

    if (action === "agendar_crear") {
      const { centroId, especialidad, medico_id, fecha_cita, hora_cita, nombre_completo, cedula, telefono, correo, motivo } = body;
      if (!centroId || !fecha_cita || !hora_cita || !nombre_completo || !telefono) {
        return res.status(400).json({ error: "Complete los campos obligatorios." });
      }
      const centro = await readById(p, "Centro", centroId);
      if (!centro || centro.estado === "Suspendido") {
        return res.status(404).json({ error: "Centro no disponible." });
      }
      const med = medico_id ? await readById(p, "Medico", medico_id) : null;
      const citasCentro = (await readAll(p, "Cita")).filter(
        (c) => c.centro_id === centroId && c.fecha_cita === fecha_cita && c.estado_cita !== "Cancelada"
      );
      if (medico_id && citasCentro.some((c) => c.medico_id === medico_id && c.hora_cita === hora_cita)) {
        return res.status(409).json({ error: "Ese horario ya fue ocupado. Elija otra hora." });
      }

      const now = new Date().toISOString();
      const pacs = (await readAll(p, "Paciente")).filter((x) => x.centro_id === centroId);
      const ciClean = String(cedula || "").trim();
      let pac = ciClean ? pacs.find((x) => String(x.cedula || "").trim().toLowerCase() === ciClean.toLowerCase()) : null;
      if (!pac) {
        pac = {
          id: randomUUID(),
          centro_id: centroId,
          codigo: `PAC-${String(pacs.length + 1).padStart(3, "0")}`,
          nombre_completo: String(nombre_completo).trim(),
          cedula: ciClean,
          telefono: String(telefono).trim(),
          correo: String(correo || "").trim(),
          activo: true,
          created_date: now,
          updated_date: now,
        };
        await p.query(
          `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
           VALUES ('Paciente', $1, $2::jsonb, NOW(), NOW())`,
          [pac.id, JSON.stringify(pac)]
        );
      }

      const cita = {
        id: randomUUID(),
        centro_id: centroId,
        paciente_id: pac.id,
        paciente_nombre: pac.nombre_completo,
        paciente_telefono: pac.telefono || String(telefono).trim(),
        paciente_correo: pac.correo || String(correo || "").trim(),
        medico_id: medico_id || "",
        medico_nombre: med?.nombre_completo || "",
        especialidad: especialidad || med?.especialidad_principal || "Medicina General",
        fecha_cita,
        hora_cita,
        tipo_atencion: "Consulta",
        notas: String(motivo || "Agendada desde enlace web 24/7").trim(),
        origen_web: true,
        estado_cita: "Programada",
        recordatorio_enviado: false,
        created_date: now,
        updated_date: now,
      };
      await p.query(
        `INSERT INTO medicapp_records (entity, id, data, created_date, updated_date)
         VALUES ('Cita', $1, $2::jsonb, NOW(), NOW())`,
        [cita.id, JSON.stringify(cita)]
      );
      return res.status(200).json({
        ok: true,
        cita: {
          id: cita.id,
          fecha_cita: cita.fecha_cita,
          hora_cita: cita.hora_cita,
          especialidad: cita.especialidad,
          medico_nombre: cita.medico_nombre,
        },
      });
    }

    if (action === "verificar_doc") {
      const { consultaId } = body;
      if (!consultaId) return res.status(400).json({ error: "Falta identificador." });
      let c = await readById(p, "Consulta", consultaId);
      if (!c) {
        const allC = await readAll(p, "Consulta");
        c = allC.find((x) => x.id_consulta === consultaId) || null;
      }
      if (!c) return res.status(404).json({ error: "Documento no encontrado." });
      const cfgs = (await readAll(p, "Configuracion")).filter((x) => x.centro_id === c.centro_id);
      const cfg = cfgs[0] || null;
      const centro = c.centro_id ? await readById(p, "Centro", c.centro_id) : null;

      return res.status(200).json({
        consulta: {
          id: c.id,
          id_consulta: c.id_consulta,
          fecha_consulta: c.fecha_consulta,
          paciente_nombre: c.paciente_nombre,
          paciente_edad: c.paciente_edad,
          paciente_cedula: c.paciente_cedula,
          paciente_alergias: c.paciente_alergias,
          especialidad: c.especialidad,
          medico_nombre: c.medico_nombre,
          medico_especialidad: c.medico_especialidad,
          medico_colegiatura: c.medico_colegiatura,
          diagnostico_cie10: c.diagnostico_cie10,
          diagnostico_descripcion: c.diagnostico_descripcion,
          plan_terapeutico: c.plan_terapeutico,
          indicaciones: c.indicaciones,
          campos_especialidad: c.campos_especialidad,
          examenes_solicitados: c.examenes_solicitados,
          dias_reposo: c.dias_reposo,
          fecha_reposo_inicio: c.fecha_reposo_inicio,
        },
        config: cfg
          ? {
              nombre_centro: cfg.nombre_centro,
              nombre_comercial: cfg.nombre_comercial,
              rif: cfg.rif,
              telefono: cfg.telefono,
              correo: cfg.correo,
              instagram: cfg.instagram,
              direccion: cfg.direccion,
              logo_url: cfg.logo_url,
              logo_recibo_url: cfg.logo_recibo_url,
              color_primario: cfg.color_primario,
              mpps: cfg.mpps,
              colegio_estado: cfg.colegio_estado,
              colegio_num: cfg.colegio_num,
              firma_digital_url: cfg.firma_digital_url,
              sello_url: cfg.sello_url,
              mostrar_qr: cfg.mostrar_qr,
              mostrar_alergias: cfg.mostrar_alergias,
            }
          : null,
        centro: centro ? { id: centro.id, nombre: centro.nombre } : null,
      });
    }

    if (action === "consentimiento_get") {
      const doc = await readById(p, "ConsentimientoFirmado", body.consentimientoId);
      if (!doc) return res.status(404).json({ error: "Consentimiento no encontrado." });
      return res.status(200).json({
        doc: {
          id: doc.id,
          titulo: doc.titulo,
          contenido: doc.contenido,
          paciente_nombre: doc.paciente_nombre,
          estado: doc.estado,
          firma_url: doc.firma_url || "",
          fecha_firma: doc.fecha_firma || "",
        },
      });
    }

    if (action === "consentimiento_firmar") {
      const doc = await readById(p, "ConsentimientoFirmado", body.consentimientoId);
      if (!doc) return res.status(404).json({ error: "Consentimiento no encontrado." });
      const updated = {
        ...doc,
        firma_url: String(body.firma_url || ""),
        estado: "Firmado",
        fecha_firma: new Date().toISOString(),
        updated_date: new Date().toISOString(),
      };
      await p.query(
        `UPDATE medicapp_records SET data = $2::jsonb, updated_date = NOW() WHERE entity = 'ConsentimientoFirmado' AND id = $1`,
        [doc.id, JSON.stringify(updated)]
      );
      return res.status(200).json({ ok: true, doc: updated });
    }

    if (action === "demo_info") {
      const centros = await readAll(p, "Centro");
      const c = centros.find((x) => x.demo_codigo === body.codigo && x.demo_activo !== false);
      if (!c) return res.status(404).json({ error: "Demo no disponible." });
      return res.status(200).json({
        centro: {
          id: c.id,
          nombre: c.nombre,
          modulo: c.modulo,
          ciudad: c.ciudad,
          telefono: c.telefono,
          correo: c.correo,
          responsable: c.contacto_nombre,
          tasa_bcv: 52,
        },
      });
    }

    return res.status(400).json({ error: "Acción pública no válida." });
  } catch {
    return res.status(500).json({ error: "Error interno del servidor." });
  }
}
