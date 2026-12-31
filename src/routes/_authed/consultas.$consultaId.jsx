import { perfilDe } from "@/lib/perfil";
import { descargarRecibo } from "@/lib/recibo";
import useCentroActivo from "@/hooks/useCentroActivo";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, Activity, Pill, ClipboardList, Pencil, Sparkles, UserCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AlergiaBanner from "@/components/AlergiaBanner";
import { Select } from "@/components/forms/FormField";
import { camposEspecialidad, signosVitales } from "@/lib/camposConsulta";
import { DOC_TIPOS, ESTADOS_ORDEN, addDays, fmtFecha, money, parseDocumentos } from "@/lib/clinica";
import DocumentoLink from "@/components/documentos/DocumentoLink";

export const Route = createFileRoute("/_authed/consultas/$consultaId")({ component: DetalleConsulta });

function Bloque({ titulo, icon: Icon, children }) {
  return (
    <section className="surface p-5">
      <h2 className="mb-3 flex items-center gap-2 text-[14px] font-semibold">
        {Icon && <Icon className="h-4 w-4 text-primary" />} {titulo}
      </h2>
      {children}
    </section>
  );
}

function Dato({ label, value }) {
  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 whitespace-pre-line text-[12.5px] text-foreground/90">{value || "—"}</p>
    </div>
  );
}

function DetalleConsulta() {
  const { centro } = useCentroActivo();
  const { consultaId } = Route.useParams();
  const [consulta, setConsulta] = useState(null);
  const [orden, setOrden] = useState(null);

  const cargar = async () => {
    const c = await base44.entities.Consulta.get(consultaId);
    setConsulta(c);
    const o = await base44.entities.Orden.filter({ consulta_id: consultaId }, { limit: 1 });
    setOrden((o?.items || [])[0] || null);
  };

  useEffect(() => {
    cargar();
  }, [consultaId]);

  if (!consulta) return <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />;

  const especialidadCampos = camposEspecialidad(consulta);
  const vitales = signosVitales(consulta);
  const documentos = parseDocumentos(orden?.documentos);
  const reintegro = consulta.dias_reposo ? addDays(consulta.fecha_reposo_inicio, consulta.dias_reposo) : null;
  const esSpa =
    /spa|est[eé]tica/i.test(consulta.especialidad || "") ||
    (Array.isArray(consulta.procedimientos_lista) && consulta.procedimientos_lista.length > 0);
  const listaProcs = Array.isArray(consulta.procedimientos_lista) && consulta.procedimientos_lista.length > 0
    ? consulta.procedimientos_lista
    : consulta.procedimiento_realizado || consulta.tipo_atencion
      ? [{ nombre: consulta.procedimiento_realizado || consulta.tipo_atencion, area: consulta.area_procedimiento || "Spa", precio: Number(consulta.precio_procedimiento || 0) }]
      : [];
  const tieneDetallesCabina = Boolean(
    consulta.zona_trabajada || consulta.parametros || consulta.insumos_usados || (consulta.reacciones && consulta.reacciones !== "Sin reacciones adversas")
  );

  const cambiarEstado = async (e) => {
    const estado = e.target.value;
    if (!orden) return;
    await base44.entities.Orden.update(orden.id, { estado });
    setOrden({ ...orden, estado });
  };

  if (esSpa) {
    return (
      <div>
        <Link to="/consultas" className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Sesiones de Spa
        </Link>

        <div className="surface mb-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow mb-1">
                Sesión {consulta.id_consulta}
                {consulta.sesion_numero ? ` · Sesión #${consulta.sesion_numero}` : ""} · {fmtFecha(consulta.fecha_consulta)}
              </p>
              <h1 className="text-2xl font-semibold leading-tight">{consulta.paciente_nombre}</h1>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                {consulta.paciente_cedula || "Sin cédula"}
                {consulta.area_procedimiento ? ` · ${consulta.area_procedimiento}` : ""}
                {consulta.medico_nombre ? ` · Especialista: ${consulta.medico_nombre}` : ""}
              </p>
            </div>
            <Link
              to="/consultas/$consultaId/editar"
              params={{ consultaId: consulta.id }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              <Pencil className="h-3.5 w-3.5" /> Editar sesión
            </Link>
          </div>
          <AlergiaBanner alergias={consulta.paciente_alergias} className="mt-3" />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Bloque titulo={`Procedimientos realizados (${listaProcs.length})`} icon={Sparkles}>
              {listaProcs.length === 0 ? (
                <p className="text-[12.5px] text-muted-foreground">Sin procedimientos detallados.</p>
              ) : (
                <div className="space-y-2">
                  {listaProcs.map((p, idx) => (
                    <div key={`${p.nombre}-${idx}`} className="flex items-center justify-between rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 text-[12.5px]">
                      <div>
                        <p className="font-semibold text-foreground">{p.nombre}</p>
                        <p className="text-[11px] text-muted-foreground">{p.area || "Spa"}</p>
                      </div>
                      <span className="font-heading text-[14px] font-bold text-primary">${money(p.precio)}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-[13px] font-bold">
                    <span>Total de la sesión</span>
                    <span className="font-heading text-[16px] text-primary">${money(consulta.precio_procedimiento)}</span>
                  </div>
                </div>
              )}
            </Bloque>

            {tieneDetallesCabina && (
              <Bloque titulo="Detalles de Cabina y Sesión" icon={Activity}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Dato label="Zona trabajada" value={consulta.zona_trabajada} />
                  <Dato label="Presión / Intensidad" value={consulta.intensidad} />
                  <Dato label="Parámetros aplicados" value={consulta.parametros} />
                  <Dato label="Insumos utilizados" value={consulta.insumos_usados} />
                  <Dato label="Reacciones observadas" value={consulta.reacciones} />
                </div>
              </Bloque>
            )}

            <Bloque titulo="Recomendaciones post-sesión" icon={FileText}>
              <Dato label="Indicaciones para el cliente" value={consulta.indicaciones} />
            </Bloque>
          </div>

          <div className="space-y-4">
            <Bloque titulo="Resumen de atención" icon={UserCheck}>
              <div className="space-y-3">
                <Dato label="Especialista / Terapeuta" value={consulta.medico_nombre || "No asignado"} />
                <Dato label="Elección por preferencia" value={consulta.por_preferencia_cliente ? "Sí, elegido por el cliente" : "Asignación por área"} />
                <Dato label="Total cobrado" value={`$${money(consulta.precio_procedimiento)}`} />
              </div>
            </Bloque>

            <Bloque titulo="Comprobante / Ficha PDF" icon={FileText}>
              <DocumentoLink
                consultaId={consulta.id}
                tipo="informe"
                className="flex items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-secondary/40"
              >
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold">Comprobante e indicaciones</span>
                  <span className="text-[10.5px] text-muted-foreground">Vista previa, PDF o enviar</span>
                </span>
              </DocumentoLink>
            </Bloque>
          </div>
        </div>
      </div>
    );
  }

  const perfil = perfilDe(consulta.especialidad);
  return (
    <div>
      <Link to="/consultas" className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Consultas
      </Link>

      <div className="surface mb-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow mb-1">Consulta {consulta.id_consulta} · {fmtFecha(consulta.fecha_consulta)}</p>
            <h1 className="text-2xl font-semibold leading-tight">{consulta.paciente_nombre}</h1>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              {consulta.paciente_cedula} · {consulta.paciente_edad} · {consulta.especialidad} · {consulta.medico_nombre}
              {consulta.medico_colegiatura ? ` · MPPS ${consulta.medico_colegiatura}` : ""}
            </p>
          </div>
          <Link
            to="/consultas/$consultaId/editar"
            params={{ consultaId: consulta.id }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[12px] font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            <Pencil className="h-3.5 w-3.5" /> Editar consulta
          </Link>
        </div>
        <AlergiaBanner alergias={consulta.paciente_alergias} className="mt-3" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Bloque titulo="Clínica" icon={Activity}>
            <div className="space-y-3">
              <Dato label="Motivo de consulta" value={consulta.motivo_consulta} />
              {perfil.examen && <Dato label="Examen físico / evolución" value={consulta.examen_fisico} />}
              {especialidadCampos.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {especialidadCampos.map((c) => <Dato key={c.label + c.value} label={c.label} value={c.value} />)}
                </div>
              )}
            </div>
          </Bloque>

          <Bloque titulo="Diagnóstico y plan" icon={Pill}>
            <div className="space-y-3">
              <Dato
                label={perfil.cie10 ? "Diagnóstico CIE-10" : "Diagnóstico"}
                value={consulta.diagnostico_cie10 ? `${consulta.diagnostico_cie10} — ${consulta.diagnostico_descripcion || ""}` : consulta.diagnostico_descripcion || ""}
              />
              <Dato label="Diagnóstico secundario" value={consulta.diagnostico_secundario} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Dato label="Plan terapéutico (Rp.)" value={consulta.plan_terapeutico} />
                <Dato label="Indicaciones (Ind.)" value={consulta.indicaciones} />
              </div>
              {perfil.examenes !== "ninguno" && <Dato label="Exámenes solicitados" value={consulta.examenes_solicitados} />}
              {consulta.dias_reposo ? (
                <Dato
                  label="Reposo"
                  value={`${consulta.dias_reposo} días desde ${fmtFecha(consulta.fecha_reposo_inicio)} · reintegro ${fmtFecha(reintegro)}`}
                />
              ) : null}
            </div>
          </Bloque>

          <Bloque titulo="Documentos de la consulta" icon={FileText}>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(DOC_TIPOS).filter(([t]) => perfil.documentos.includes(t)).map(([tipo, meta]) => {
                const emitido = documentos.some((d) => d.tipo === tipo);
                return (
                  <DocumentoLink
                    key={tipo}
                    consultaId={consulta.id}
                    tipo={tipo}
                    className="flex items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-secondary/40"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold">{meta.label}</span>
                      <span className="text-[10.5px] text-muted-foreground">
                        {emitido ? "Emitido · ver de nuevo" : "Vista previa y PDF"}
                      </span>
                    </span>
                  </DocumentoLink>
                );
              })}
            </div>
          </Bloque>
        </div>

        <div className="space-y-4">
          {perfil.signos && (
          <Bloque titulo="Signos vitales">
            {vitales.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">Sin signos vitales registrados.</p>
            ) : (
              <dl className="grid grid-cols-2 gap-3">
                {vitales.map((v) => (
                  <div key={v.label}>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{v.label}</dt>
                    <dd className="text-[13px] font-semibold text-primary">{v.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Bloque>
          )}
          <button type="button" className="w-full rounded-xl bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground" onClick={() => descargarRecibo(consulta, centro)}>
            Descargar recibo (PDF)
          </button>

          <Bloque titulo="Control de farmacia y órdenes" icon={ClipboardList}>
            {orden ? (
              <div className="space-y-3">
                <p className="text-[11.5px] text-muted-foreground">
                  Orden vinculada 1 a 1 · {documentos.length} documento(s) consolidados
                </p>
                <Select value={orden.estado} onChange={cambiarEstado}>
                  {ESTADOS_ORDEN.map((e) => <option key={e}>{e}</option>)}
                </Select>
                <ul className="space-y-1.5">
                  {documentos.length === 0 && <li className="text-[12px] text-muted-foreground">Aún sin documentos emitidos.</li>}
                  {documentos.map((d) => (
                    <li key={d.tipo}>
                      <DocumentoLink
                        consultaId={consulta.id}
                        tipo={d.tipo}
                        className="flex w-full items-center justify-between rounded-lg border border-border px-2.5 py-1.5 text-left text-[11.5px] hover:bg-secondary"
                      >
                        <span className="font-medium">{DOC_TIPOS[d.tipo].corto}</span>
                        <span className="text-muted-foreground">{fmtFecha(d.fecha)}</span>
                      </DocumentoLink>
                    </li>
                  ))}
                </ul>
                <Link to="/ordenes" className="text-[11.5px] font-semibold text-primary hover:underline">
                  Ver control de órdenes
                </Link>
              </div>
            ) : (
              <p className="text-[12px] text-muted-foreground">Sin orden asociada.</p>
            )}
          </Bloque>
        </div>
      </div>
    </div>
  );
}
