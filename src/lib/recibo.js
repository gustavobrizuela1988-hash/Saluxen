import { jsPDF } from "jspdf";

export function descargarRecibo(c, centro) {
  const doc = new jsPDF();
  const items = c.procedimientos_lista?.length
    ? c.procedimientos_lista
    : [{ nombre: c.tipo_atencion || "Consulta", precio: c.precio_procedimiento || 0 }];
  doc.setFontSize(16);
  doc.text(String(centro?.nombre || "Recibo"), 14, 18);
  doc.setFontSize(10);
  doc.text([`Recibo ${c.id_consulta || ""}  ·  ${c.fecha_consulta || ""}`, `Paciente: ${c.paciente_nombre || ""}`, `Atendido por: ${c.medico_nombre || ""}`], 14, 26);
  let y = 48;
  items.forEach((i) => {
    const lineas = doc.splitTextToSize(String(i.nombre), 140);
    doc.text(lineas, 14, y);
    doc.text(`$${Number(i.precio || 0).toFixed(2)}`, 196, y, { align: "right" });
    y += 7 * lineas.length;
  });
  doc.line(14, y, 196, y);
  doc.setFontSize(12);
  doc.text(`Total (USD): $${items.reduce((t, i) => t + Number(i.precio || 0), 0).toFixed(2)}`, 196, y + 9, { align: "right" });
  doc.save(`recibo-${c.id_consulta || "consulta"}.pdf`);
}
