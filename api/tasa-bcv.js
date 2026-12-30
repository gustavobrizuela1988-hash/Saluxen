export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
  try {
    const r = await fetch("https://ve.dolarapi.com/v1/dolares/oficial", {
      headers: { Accept: "application/json" },
    });
    if (r.ok) {
      const data = await r.json();
      const tasa = Number(data?.promedio || data?.venta || data?.compra || 0);
      if (tasa > 0) {
        return res.status(200).json({
          ok: true,
          tasa: Number(tasa.toFixed(2)),
          fuente: "BCV Oficial",
          fecha: data?.fechaActualizacion || new Date().toISOString(),
        });
      }
    }
  } catch {
    // fallback below
  }

  try {
    const r2 = await fetch("https://pydolarve.org/api/v1/dollar?page=bcv", {
      headers: { Accept: "application/json" },
    });
    if (r2.ok) {
      const d2 = await r2.json();
      const tasa2 = Number(d2?.monitors?.usd?.price || 0);
      if (tasa2 > 0) {
        return res.status(200).json({
          ok: true,
          tasa: Number(tasa2.toFixed(2)),
          fuente: "BCV",
          fecha: new Date().toISOString(),
        });
      }
    }
  } catch {
    // ignore
  }

  return res.status(200).json({ ok: false, tasa: null });
}
