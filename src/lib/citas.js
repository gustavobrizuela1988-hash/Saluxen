import { base44 } from "@/api/base44Client";
import { filtroCentro } from "@/lib/centroActual";

export async function finalizarCitaConDescuento(cita, extra = {}) {
  if (!cita?.id) return;
  const yaDescontado = Boolean(cita.descuento_aplicado);
  await base44.entities.Cita.update(cita.id, {
    ...extra,
    estado_cita: "Finalizada",
    descuento_aplicado: true,
    fecha_finalizacion: new Date().toISOString(),
  });

  // Idempotencia: paquetes e inventario se descuentan UNA SOLA VEZ al finalizar
  if (yaDescontado) return;

  if (cita.paquete_cliente_id) {
    try {
      const paq = await base44.entities.PaqueteCliente.get(cita.paquete_cliente_id);
      if (paq && Number(paq.sesiones_restantes || 0) > 0) {
        const consumidas = Number(paq.sesiones_consumidas || 0) + 1;
        const restantes = Math.max(0, Number(paq.sesiones_totales || 0) - consumidas);
        await base44.entities.PaqueteCliente.update(paq.id, {
          sesiones_consumidas: consumidas,
          sesiones_restantes: restantes,
          estado: restantes === 0 ? "Completado" : "Activo",
        });
      }
    } catch {
      // Silencioso
    }
  }

  // Descuento automático de insumos en Inventario si coinciden por nombre
  const insumosTexto = String(extra.insumos_usados || cita.servicio_insumos || "").trim();
  if (insumosTexto) {
    try {
      const f = await filtroCentro();
      const invPage = await base44.entities.InventarioItem.filter(f, { limit: 200 });
      const itemsInv = invPage?.items || [];
      const tokens = insumosTexto.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      for (const item of itemsInv) {
        const nom = String(item.nombre || "").toLowerCase();
        if (tokens.some((t) => nom.includes(t) || t.includes(nom)) && Number(item.stock || 0) > 0) {
          await base44.entities.InventarioItem.update(item.id, { stock: Math.max(0, Number(item.stock) - 1) });
        }
      }
    } catch {
      // Silencioso
    }
  }

  // Acumular horas de uso en equipos clínicos para alertas de mantenimiento
  if (cita.equipo_id) {
    try {
      const rec = await base44.entities.RecursoClinico.get(cita.equipo_id);
      if (rec) {
        const horasAdd = Number(cita.duracion_total_min || 45) / 60;
        await base44.entities.RecursoClinico.update(rec.id, {
          horas_uso: Number((Number(rec.horas_uso || 0) + horasAdd).toFixed(2)),
        });
      }
    } catch {
      // Silencioso
    }
  }
}
