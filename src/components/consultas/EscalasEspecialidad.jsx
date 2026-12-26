import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  ESCALAS_CLINICAS,
  obtenerEscalasPorEspecialidad,
  prefillValoresEscala,
} from "@/lib/escalasClinicas";
import { Activity, CheckCircle2, ChevronDown, ChevronUp, History, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const RIESGO_STYLE = {
  bajo: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderado: "bg-amber-50 text-amber-700 border-amber-200",
  alto: "bg-orange-50 text-orange-700 border-orange-200",
  critico: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function EscalasEspecialidad({
  especialidad,
  signos,
  paciente,
  escalasConsulta = [],
  onChangeEscalas,
}) {
  const [verTodas, setVerTodas] = useState(false);
  const [escalaActivaId, setEscalaActivaId] = useState("");
  const [valores, setValores] = useState({});
  const [historial, setHistorial] = useState([]);
  const [mostrarHistorial, setMostrarHistorial] = useState(false);

  const escalasDisponibles = useMemo(() => {
    return verTodas ? ESCALAS_CLINICAS : obtenerEscalasPorEspecialidad(especialidad);
  }, [especialidad, verTodas]);

  const escalaActiva = useMemo(
    () => ESCALAS_CLINICAS.find((e) => e.id === escalaActivaId) || null,
    [escalaActivaId]
  );

  useEffect(() => {
    if (!paciente?.id) {
      setHistorial([]);
      return;
    }
    base44.entities.EscalaAplicada.filter({ paciente_id: paciente.id }, "-fecha", 30)
      .then((res) => setHistorial(Array.isArray(res) ? res : []))
      .catch(() => setHistorial([]));
  }, [paciente?.id]);

  const seleccionarEscala = (esc) => {
    if (escalaActivaId === esc.id) {
      setEscalaActivaId("");
      return;
    }
    setEscalaActivaId(esc.id);
    setValores(prefillValoresEscala(esc, signos, paciente));
  };

  const resultado = useMemo(() => {
    if (!escalaActiva) return null;
    try {
      return escalaActiva.calcular(valores);
    } catch {
      return null;
    }
  }, [escalaActiva, valores]);

  const agregarEscala = () => {
    if (!escalaActiva || !resultado) return;
    const nueva = {
      escala_id: escalaActiva.id,
      escala_nombre: escalaActiva.nombre,
      especialidad: especialidad || "General",
      valores,
      puntaje: resultado.puntaje,
      riesgo: resultado.riesgo,
      categoria: resultado.categoria,
      interpretacion: resultado.interpretacion,
      conducta: resultado.conducta || "",
      fecha: new Date().toISOString(),
    };
    const filtradas = escalasConsulta.filter((x) => x.escala_id !== escalaActiva.id);
    onChangeEscalas([...filtradas, nueva]);
    setEscalaActivaId("");
  };

  const quitarEscala = (id) => {
    onChangeEscalas(escalasConsulta.filter((x) => x.escala_id !== id));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-teal-600" />
          <div>
            <h4 className="text-sm font-semibold text-slate-800">
              Escalas Clínicas Digitales ({especialidad || "Generales"})
            </h4>
            <p className="text-[11px] text-slate-500">
              Pre-llenadas automáticamente con los signos vitales y edad del paciente.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {historial.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setMostrarHistorial((v) => !v)}
            >
              <History className="w-3.5 h-3.5 mr-1 text-teal-600" />
              Evolución ({historial.length})
              {mostrarHistorial ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-teal-700"
            onClick={() => setVerTodas((v) => !v)}
          >
            {verTodas ? "Solo mi especialidad" : "Ver todas las escalas"}
          </Button>
        </div>
      </div>

      {/* Historial previo del paciente */}
      {mostrarHistorial && historial.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5 max-h-44 overflow-y-auto">
          <p className="text-[11px] font-semibold text-slate-600 uppercase">
            Evolución en consultas anteriores
          </p>
          {historial.map((h, i) => (
            <div key={h.id || i} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1 last:border-0">
              <div>
                <span className="font-medium text-slate-800">{h.escala_nombre}</span>
                <span className="text-slate-400 ml-2">
                  {h.fecha ? new Date(h.fecha).toLocaleDateString("es-VE") : ""}
                </span>
              </div>
              <Badge variant="outline" className={RIESGO_STYLE[h.riesgo] || RIESGO_STYLE.bajo}>
                {h.puntaje} · {h.categoria}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {/* Botones de escalas disponibles */}
      <div className="flex flex-wrap gap-1.5">
        {escalasDisponibles.map((esc) => {
          const yaAgregada = escalasConsulta.some((x) => x.escala_id === esc.id);
          const activa = escalaActivaId === esc.id;
          return (
            <button
              key={esc.id}
              type="button"
              onClick={() => seleccionarEscala(esc)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                activa
                  ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                  : yaAgregada
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-white text-slate-700 border-slate-200 hover:border-teal-300"
              }`}
            >
              {yaAgregada ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {esc.nombre.split("—")[0].trim()}
            </button>
          );
        })}
      </div>

      {/* Calculadora activa */}
      {escalaActiva && (
        <div className="rounded-lg border border-teal-200 bg-white p-3.5 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">{escalaActiva.nombre}</p>
            <p className="text-xs text-slate-500">{escalaActiva.descripcion}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {escalaActiva.campos.map((c) => (
              <div key={c.key} className="space-y-1">
                {c.type === "boolean" ? (
                  <label className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded-md border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(valores[c.key])}
                      onChange={(e) => setValores((prev) => ({ ...prev, [c.key]: e.target.checked }))}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    <span>{c.label}</span>
                  </label>
                ) : c.type === "select" ? (
                  <div>
                    <Label className="text-[11px] text-slate-600">{c.label}</Label>
                    <select
                      value={valores[c.key] ?? ""}
                      onChange={(e) => setValores((prev) => ({ ...prev, [c.key]: e.target.value }))}
                      className="w-full h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                    >
                      {c.options.map((op) => (
                        <option key={op.value} value={op.value}>
                          {op.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <Label className="text-[11px] text-slate-600">{c.label}</Label>
                    <Input
                      type="number"
                      min={c.min}
                      max={c.max}
                      step={c.step || "1"}
                      placeholder={c.placeholder || ""}
                      value={valores[c.key] ?? ""}
                      onChange={(e) => setValores((prev) => ({ ...prev, [c.key]: e.target.value }))}
                      className="h-8 text-xs"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {resultado && (
            <div className={`rounded-lg border p-3 ${RIESGO_STYLE[resultado.riesgo] || RIESGO_STYLE.bajo}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">
                  Resultado: {resultado.puntaje} — {resultado.categoria}
                </span>
                <Button type="button" size="sm" onClick={agregarEscala} className="h-7 bg-teal-600 hover:bg-teal-700 text-white text-xs">
                  Guardar en consulta
                </Button>
              </div>
              <p className="text-xs mt-1">{resultado.interpretacion}</p>
              {resultado.conducta && (
                <p className="text-[11px] mt-1 opacity-90">
                  <strong>Conducta sugerida:</strong> {resultado.conducta}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Escalas ya agregadas a esta consulta */}
      {escalasConsulta.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-600 uppercase">Escalas registradas en esta consulta</p>
          {escalasConsulta.map((e) => (
            <div
              key={e.escala_id}
              className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-800">{e.escala_nombre}</span>
                <span className="ml-2 font-bold text-teal-700">{e.puntaje}</span>
                <span className="ml-1.5 text-slate-500">({e.categoria})</span>
              </div>
              <button
                type="button"
                onClick={() => quitarEscala(e.escala_id)}
                className="text-slate-400 hover:text-rose-600"
                title="Quitar escala"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
