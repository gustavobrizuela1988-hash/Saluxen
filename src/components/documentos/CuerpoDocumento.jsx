import { fmtFecha, money } from "@/lib/clinica";

function Diagnostico({ consulta }) {
  return (
    <div style={{ marginTop: 10, fontSize: 10.5 }}>
      <p style={{ color: "#4a6b72", fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6 }}>Diagnóstico CIE-10</p>
      <p style={{ fontWeight: 700 }}>
        {consulta.diagnostico_cie10 ? `${consulta.diagnostico_cie10} — ${consulta.diagnostico_descripcion || ""}` : "—"}
      </p>
      {consulta.diagnostico_secundario ? (
        <p style={{ color: "#4a6b72" }}>Secundario: {consulta.diagnostico_secundario}</p>
      ) : null}
    </div>
  );
}

function ListaExamenes({ texto }) {
  const items = String(texto || "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (items.length === 0) return <p style={{ fontSize: 11, color: "#4a6b72" }}>—</p>;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 4 }}>
      {items.map((item, i) => (
        <div
          key={`${item}-${i}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            border: "1px solid #cfdadd",
            borderRadius: 5,
            padding: "3px 7px",
            fontSize: 10,
            background: "#f7fbfb",
          }}
        >
          <span
            style={{
              width: 11,
              height: 11,
              border: "1.2px solid #0f3b3f",
              borderRadius: 2,
              background: "#e3f1ef",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: 8, fontWeight: 700, lineHeight: 1, color: "#0f3b3f" }}>✓</span>
          </span>
          <span style={{ lineHeight: 1.25 }}>{item}</span>
        </div>
      ))}
    </div>
  );
}

function Bloque({ label, children }) {
  return (
    <div style={{ marginBottom: 9 }}>
      <p style={{ color: "#4a6b72", fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6 }}>{label}</p>
      <p style={{ fontSize: 10.5, whiteSpace: "pre-line", lineHeight: 1.5 }}>{children || "—"}</p>
    </div>
  );
}

export default function CuerpoDocumento({ consulta, tipo }) {
  const esSpa =
    /spa|est[eé]tica/i.test(consulta?.especialidad || "") ||
    (Array.isArray(consulta?.procedimientos_lista) && consulta.procedimientos_lista.length > 0);

  if (esSpa) {
    const lista =
      Array.isArray(consulta.procedimientos_lista) && consulta.procedimientos_lista.length > 0
        ? consulta.procedimientos_lista
        : [
            {
              nombre: consulta.procedimiento_realizado || consulta.tipo_atencion || "Sesión de Spa",
              area: consulta.area_procedimiento || "Spa",
              precio: Number(consulta.precio_procedimiento || 0),
            },
          ];
    const total = Number(
      consulta.precio_procedimiento ?? lista.reduce((s, p) => s + Number(p.precio || 0), 0)
    );

    return (
      <div>
        <p style={{ color: "#4a6b72", fontSize: 9.5, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 6 }}>
          Detalle de procedimientos realizados
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5, marginBottom: 14 }}>
          <thead>
            <tr style={{ background: "#f2f7f7", borderBottom: "1.5px solid #12736b" }}>
              <th style={{ textAlign: "left", padding: "6px 8px" }}>Procedimiento / Servicio</th>
              <th style={{ textAlign: "left", padding: "6px 8px" }}>Área</th>
              <th style={{ textAlign: "right", padding: "6px 8px" }}>Monto ($)</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p, idx) => (
              <tr key={`${p.nombre}-${idx}`} style={{ borderBottom: "1px solid #e1ecec" }}>
                <td style={{ padding: "6px 8px", fontWeight: 600 }}>{p.nombre}</td>
                <td style={{ padding: "6px 8px", color: "#4a6b72" }}>{p.area || "Spa"}</td>
                <td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 600 }}>${money(p.precio)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ background: "#f7fbfb", borderTop: "1.5px solid #12736b" }}>
              <td colSpan={2} style={{ padding: "8px", fontWeight: 700, fontSize: 11.5 }}>
                TOTAL DE LA SESIÓN
              </td>
              <td style={{ padding: "8px", textAlign: "right", fontWeight: 700, fontSize: 13, color: "#12736b" }}>
                ${money(total)}
              </td>
            </tr>
          </tfoot>
        </table>

        {(consulta.zona_trabajada || consulta.parametros || consulta.insumos_usados) && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
            {consulta.zona_trabajada && <Bloque label="Zona trabajada">{consulta.zona_trabajada}</Bloque>}
            {consulta.parametros && <Bloque label="Parámetros">{consulta.parametros}</Bloque>}
          </div>
        )}

        <Bloque label="Recomendaciones e indicaciones post-sesión">
          {consulta.indicaciones || "Seguir las indicaciones de cuidado recomendadas por el especialista."}
        </Bloque>
      </div>
    );
  }

  if (tipo === "recipe") {
    return (
      <div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
          <div>
            <p style={{ fontSize: 20, fontWeight: 700 }}>Rp.</p>
            <div style={{ borderTop: "1px solid #cfdadd", margin: "4px 0 8px" }} />
            <p style={{ fontSize: 11, whiteSpace: "pre-line", lineHeight: 1.55 }}>{consulta.plan_terapeutico || "—"}</p>
          </div>
          <div style={{ borderLeft: "1px solid #cfdadd", paddingLeft: 18 }}>
            <p style={{ fontSize: 20, fontWeight: 700 }}>Ind.</p>
            <div style={{ borderTop: "1px solid #cfdadd", margin: "4px 0 8px" }} />
            <p style={{ fontSize: 11, whiteSpace: "pre-line", lineHeight: 1.55 }}>{consulta.indicaciones || "—"}</p>
          </div>
        </div>
        {consulta.examenes_solicitados ? (
          <div style={{ marginTop: 16 }}>
            <p style={{ color: "#4a6b72", fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 2 }}>
              Exámenes solicitados
            </p>
            <ListaExamenes texto={consulta.examenes_solicitados} />
          </div>
        ) : null}
        <Diagnostico consulta={consulta} />
      </div>
    );
  }

  if (tipo === "informe") {
    return (
      <div>
        <p style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 }}>INFORME MÉDICO</p>
        <p style={{ fontSize: 9, color: "#4a6b72", marginBottom: 10 }}>
          Evolución clínica · {consulta.tipo_atencion || "Consulta"}
        </p>
        <Bloque label="Motivo de consulta">{consulta.motivo_consulta}</Bloque>
        <Bloque label="Examen físico / evolución">{consulta.examen_fisico}</Bloque>
        {consulta.__campos?.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 9 }}>
            {consulta.__campos.map((c) => (
              <div key={`${c.label}-${c.value}`}>
                <p style={{ color: "#4a6b72", fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6 }}>{c.label}</p>
                <p style={{ fontSize: 10.5 }}>{c.value}</p>
              </div>
            ))}
          </div>
        ) : null}
        <Diagnostico consulta={consulta} />
        <div style={{ marginTop: 10 }}>
          <Bloque label="Plan terapéutico">{consulta.plan_terapeutico}</Bloque>
          <Bloque label="Indicaciones">{consulta.indicaciones}</Bloque>
        </div>
      </div>
    );
  }

  if (tipo === "laboratorio") {
    return (
      <div>
        <p style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 8 }}>ORDEN DE EXÁMENES</p>
        <p style={{ color: "#4a6b72", fontSize: 9, textTransform: "uppercase", letterSpacing: 0.6 }}>Exámenes solicitados</p>
        <div style={{ minHeight: 90 }}>
          <ListaExamenes texto={consulta.examenes_solicitados} />
        </div>
        <Bloque label="Datos clínicos">{consulta.motivo_consulta}</Bloque>
        <Diagnostico consulta={consulta} />
      </div>
    );
  }

  const inicio = consulta.fecha_reposo_inicio || consulta.fecha_consulta;
  const dias = Number(consulta.dias_reposo || 0);
  const reintegroDate = new Date(inicio || Date.now());
  reintegroDate.setDate(reintegroDate.getDate() + dias);

  return (
    <div>
      <p style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 10 }}>JUSTIFICATIVO DE REPOSO MÉDICO</p>
      <p style={{ fontSize: 11, lineHeight: 1.9 }}>
        Se certifica que el(la) paciente <strong>{consulta.paciente_nombre}</strong>, titular de la cédula{" "}
        <strong>{consulta.paciente_cedula}</strong>, requiere <strong>{dias} días</strong> de reposo a partir del{" "}
        {fmtFecha(inicio)}.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 16, fontSize: 10.5 }}>
        <div>
          <p style={{ color: "#4a6b72", fontSize: 9 }}>DÍAS DE REPOSO</p>
          <p style={{ fontWeight: 700 }}>{dias || "—"}</p>
        </div>
        <div>
          <p style={{ color: "#4a6b72", fontSize: 9 }}>FECHA DE INICIO</p>
          <p style={{ fontWeight: 700 }}>{fmtFecha(inicio)}</p>
        </div>
        <div>
          <p style={{ color: "#4a6b72", fontSize: 9 }}>REINTEGRO ESTIMADO</p>
          <p style={{ fontWeight: 700 }}>{fmtFecha(reintegroDate)}</p>
        </div>
      </div>
      <Diagnostico consulta={consulta} />
    </div>
  );
}