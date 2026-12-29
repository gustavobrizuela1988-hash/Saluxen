export const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const DIAS_ORDEN = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const HORAS_DEFAULT = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

export function formatearHora12(hhmm) {
  const [hStr, mStr] = String(hhmm || "08:00").split(":");
  const h = Number(hStr);
  const m = mStr || "00";
  if (!Number.isFinite(h)) return String(hhmm || "");
  const sufijo = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${m} ${sufijo}`;
}

export function medicoTieneEspecialidad(medico, especialidad) {
  if (!especialidad) return true;
  const target = String(especialidad).trim().toLowerCase();
  const principal = String(medico?.especialidad_principal || "").trim().toLowerCase();
  if (principal === target) return true;
  const sec = Array.isArray(medico?.especialidades_secundarias) ? medico.especialidades_secundarias : [];
  return sec.some((s) => String(s || "").trim().toLowerCase() === target);
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "08:00").split(":").map(Number);
  return (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 0);
}

function toHHMM(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function resumenHorarios(bloques = []) {
  if (!Array.isArray(bloques) || bloques.length === 0) return "";
  return bloques
    .map((b) => `${String(b.dia || "").slice(0, 3)} ${formatearHora12(b.inicio)} - ${formatearHora12(b.fin)}`)
    .join(" · ");
}

export function rangoHorarioDia(bloques = [], diaNombre = "") {
  const delDia = (bloques || []).filter((b) => !diaNombre || b.dia === diaNombre);
  if (delDia.length === 0) return "08:00 am - 05:00 pm";
  return delDia
    .map((b) => `${formatearHora12(b.inicio || "08:00")} - ${formatearHora12(b.fin || "13:00")}`)
    .join(" / ");
}

export function fechasDisponiblesMedico(medico, diasAdelante = 30, citasOcupadas = []) {
  const bloques = Array.isArray(medico?.horarios_atencion) ? medico.horarios_atencion : [];
  const maxDia = Number(medico?.max_pacientes_dia || 0);
  const res = [];
  const hoy = new Date();
  for (let i = 0; i < diasAdelante; i += 1) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i);
    const diaNombre = DIAS_SEMANA[d.getDay()];
    if (bloques.length > 0 && !bloques.some((b) => b.dia === diaNombre)) continue;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const citasDelDia = (citasOcupadas || []).filter(
      (c) => c.fecha_cita === iso && c.estado_cita !== "Cancelada" && (!medico?.id || c.medico_id === medico.id)
    ).length;

    // Si alcanzó el máximo diario de pacientes configurado por el médico, saltar automáticamente a otros días
    if (maxDia > 0 && citasDelDia >= maxDia) continue;

    const rango = rangoHorarioDia(bloques, diaNombre);
    const label = d.toLocaleDateString("es-VE", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
    res.push({
      iso,
      label,
      diaNombre,
      rango,
      cuposRestantes: maxDia > 0 ? Math.max(0, maxDia - citasDelDia) : null,
    });
  }
  return res;
}

export function horasDisponiblesMedico(medico, fechaIso, citasOcupadas = []) {
  const bloques = Array.isArray(medico?.horarios_atencion) ? medico.horarios_atencion : [];
  const maxDia = Number(medico?.max_pacientes_dia || 0);
  const citasDia = (citasOcupadas || []).filter(
    (c) => c.fecha_cita === fechaIso && c.estado_cita !== "Cancelada" && (!medico?.id || c.medico_id === medico.id)
  );
  const ocupadas = new Set(citasDia.map((c) => c.hora_cita));

  if (maxDia > 0 && citasDia.length >= maxDia) {
    return { atiendeHoy: false, cupoLleno: true, horas: [], diasAtencion: [], rangoDia: "" };
  }

  if (bloques.length === 0) {
    const horas = HORAS_DEFAULT.filter((h) => !ocupadas.has(h));
    return { atiendeHoy: horas.length > 0, horas, diasAtencion: [], rangoDia: "08:00 am - 05:00 pm" };
  }

  const diasAtencion = Array.from(new Set(bloques.map((b) => b.dia).filter(Boolean)));
  if (!fechaIso) {
    return { atiendeHoy: true, horas: HORAS_DEFAULT.filter((h) => !ocupadas.has(h)), diasAtencion, rangoDia: "" };
  }

  const [y, m, d] = String(fechaIso).split("-").map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const diaNombre = DIAS_SEMANA[dateObj.getDay()];

  const delDia = bloques.filter((b) => b.dia === diaNombre);
  if (delDia.length === 0) {
    return { atiendeHoy: false, horas: [], diasAtencion, diaNombre, rangoDia: "" };
  }

  const slots = new Set();
  for (const b of delDia) {
    const start = toMinutes(b.inicio || "08:00");
    const end = toMinutes(b.fin || "13:00");
    const step = Math.max(10, Number(b.intervalo) || 30);
    for (let cur = start; cur + step <= end; cur += step) {
      const hhmm = toHHMM(cur);
      if (!ocupadas.has(hhmm)) slots.add(hhmm);
    }
  }

  const horas = Array.from(slots).sort();
  return {
    atiendeHoy: horas.length > 0,
    horas,
    diasAtencion,
    diaNombre,
    rangoDia: rangoHorarioDia(bloques, diaNombre),
  };
}
