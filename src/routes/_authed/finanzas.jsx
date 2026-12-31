import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, CreditCard, Package, Plus, RefreshCw, ShieldCheck, Tag, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { catalogo, invalidarCatalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { useAuth } from "@/lib/AuthContext";
import useCentroActivo from "@/hooks/useCentroActivo";
import { obtenerContextoPanel } from "@/lib/contextoEspecialidad";
import PageHeader from "@/components/PageHeader";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import DetalleMovimiento from "@/components/finanzas/DetalleMovimiento";
import MovimientoForm from "@/components/finanzas/MovimientoForm";
import InventarioTab from "@/components/finanzas/InventarioTab";
import TarifarioTab from "@/components/finanzas/TarifarioTab";
import SegurosComisionesTab from "@/components/finanzas/SegurosComisionesTab";
import PaquetesMembresiasTab from "@/components/finanzas/PaquetesMembresiasTab";
import { fmtFecha, money, toISODate } from "@/lib/clinica";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/finanzas")({ component: Finanzas });

const mesActual = () => toISODate(new Date()).slice(0, 7);

function Finanzas() {
  const { user } = useAuth();
  const { centro } = useCentroActivo();
  const ctx = obtenerContextoPanel({ user, centro });
  const [tab, setTab] = useState("movimientos");
  const [mes, setMes] = useState(mesActual);
  const [verTodosMeses, setVerTodosMeses] = useState(true);
  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [nuevo, setNuevo] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [cobroItem, setCobroItem] = useState(null);
  const [cobroEstado, setCobroEstado] = useState("Pagado");
  const [cobroMetodo, setCobroMetodo] = useState("Pago Móvil");
  const [cobroRef, setCobroRef] = useState("");
  const [tipo, setTipo] = useState("");
  const [tasaDia, setTasaDia] = useState("52");
  const [actualizandoBcv, setActualizandoBcv] = useState(false);
  const [cfgId, setCfgId] = useState(null);

  const sincronizarBcv = async (silencioso = false) => {
    setActualizandoBcv(true);
    try {
      const r = await fetch("/api/tasa-bcv");
      const data = await r.json();
      if (data?.ok && Number(data.tasa) > 0) {
        const val = Number(data.tasa);
        setTasaDia(String(val));
        try {
          localStorage.setItem("saluxen_bcv_fecha", toISODate(new Date()));
          localStorage.setItem("saluxen_bcv_tasa", String(val));
        } catch {}
        if (!silencioso) toast.success(`Tasa BCV actualizada: Bs ${money(val)} / USD`);
      } else if (!silencioso) {
        toast.info("No se pudo consultar BCV en línea. Puedes editar la tasa manualmente.");
      }
    } catch {
      if (!silencioso) toast.info("No se pudo consultar BCV en línea.");
    } finally {
      setActualizandoBcv(false);
    }
  };

  useEffect(() => {
    catalogo.configuracion().then((cfg) => {
      if (cfg) {
        setCfgId(cfg.id);
        if (cfg.tasa_bcv) setTasaDia(String(cfg.tasa_bcv));
      }
    });
    const hoyStr = toISODate(new Date());
    let yaHoy = false;
    try {
      yaHoy = localStorage.getItem("saluxen_bcv_fecha") === hoyStr;
      const guardada = localStorage.getItem("saluxen_bcv_tasa");
      if (yaHoy && guardada) setTasaDia(guardada);
    } catch {}
    if (!yaHoy) sincronizarBcv(true);
  }, []);

  const guardarTasa = async () => {
    const valor = Number(tasaDia) || 52;
    if (cfgId) {
      await base44.entities.Configuracion.update(cfgId, { tasa_bcv: valor });
    } else {
      const creado = await base44.entities.Configuracion.create(await conCentro({ clave: "principal", tasa_bcv: valor }));
      setCfgId(creado.id);
    }
    invalidarCatalogo();
    toast.success(`Tasa del día guardada: Bs ${money(valor)} / USD`);
  };

  const cargar = async () => {
    setCargando(true);
    const f = await filtroCentro();
    const query = verTodosMeses
      ? f
      : { ...f, fecha: { $gte: `${mes}-01`, $lte: `${mes}-31` } };
    const page = await base44.entities.Movimiento.filter(query, { sort: "-fecha", limit: 300 });
    setMovimientos(page?.items || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, [mes, verTodosMeses]);

  const visibles = useMemo(() => {
    if (!tipo) return movimientos;
    if (tipo === "Pendiente" || tipo === "Crédito") {
      return movimientos.filter((m) => m.tipo === "Ingreso" && (m.estado_pago || "Pagado") === tipo);
    }
    return movimientos.filter((m) => m.tipo === tipo);
  }, [movimientos, tipo]);

  const ingresos = movimientos.filter((m) => m.tipo === "Ingreso" && (m.estado_pago || "Pagado") === "Pagado").reduce((t, m) => t + Number(m.monto || 0), 0);
  const pendientesCobro = movimientos
    .filter((m) => m.tipo === "Ingreso" && (m.estado_pago || "Pagado") === "Pendiente")
    .reduce((t, m) => t + Number(m.monto || 0), 0);
  const enCredito = movimientos
    .filter((m) => m.tipo === "Ingreso" && m.estado_pago === "Crédito")
    .reduce((t, m) => t + Number(m.monto || 0), 0);
  const egresos = movimientos.filter((m) => m.tipo === "Egreso").reduce((t, m) => t + Number(m.monto || 0), 0);
  const balance = ingresos - egresos;

  const abrirCobro = (m) => {
    setCobroItem(m);
    setCobroEstado(m.estado_pago && m.estado_pago !== "Pendiente" ? m.estado_pago : "Pagado");
    setCobroMetodo(m.metodo_pago && m.metodo_pago !== "Pendiente" ? m.metodo_pago : "Pago Móvil");
    setCobroRef(m.referencia_pago || "");
  };

  const guardarCobro = async (e) => {
    e.preventDefault();
    if (!cobroItem) return;
    const tasa = Number(tasaDia) || 52;
    const montoBs = Number((Number(cobroItem.monto || 0) * tasa).toFixed(2));
    await base44.entities.Movimiento.update(cobroItem.id, {
      estado_pago: cobroEstado,
      metodo_pago: cobroEstado === "Pendiente" ? "Pendiente" : cobroMetodo,
      referencia_pago: cobroRef.trim(),
      tasa_cambio: tasa,
      monto_bs: montoBs,
    });
    toast.success(`Movimiento marcado como ${cobroEstado}.`);
    setCobroItem(null);
    cargar();
  };

  const eliminar = async (m) => {
    await base44.entities.Movimiento.delete(m.id);
    setMovimientos((prev) => prev.filter((x) => x.id !== m.id));
  };

  return (
    <div>
      <PageHeader
        eyebrow={ctx.esSpa ? "Control financiero e inventario · Spa" : "Control financiero e inventario clínico"}
        title={ctx.esSpa ? "Caja, Pagos e Inventario" : "Ingresos, egresos e inventario"}
        description={
          ctx.esSpa
            ? "Control de caja, pagos, créditos, precios editables de procedimientos e inventario de insumos."
            : "Control de caja, costos, gastos, precios editables de tratamientos y stock de medicinas, descartables y vacunas con vencimiento."
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerTodosMeses((v) => !v)}
            className={cn(
              "h-9 rounded-lg border px-3 text-[12px] font-semibold transition-all",
              verTodosMeses ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground"
            )}
          >
            {verTodosMeses ? "Mostrando todos los meses" : "Filtrar por mes"}
          </button>
          {!verTodosMeses && (
            <input
              type="month"
              value={mes}
              onChange={(e) => setMes(e.target.value || mesActual())}
              className="h-9 rounded-lg border border-border bg-card px-3 text-[12.5px] font-medium text-foreground shadow-sm outline-none focus:border-primary/60"
            />
          )}
          <Button onClick={() => setNuevo(true)}>
            <Plus className="h-3.5 w-3.5" /> Nuevo movimiento
          </Button>
        </div>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="font-semibold text-foreground">Tasa BCV del día (USD → Bs):</span>
          <input
            type="number"
            step="any"
            value={tasaDia}
            onChange={(e) => setTasaDia(e.target.value)}
            className="h-8 w-24 rounded-lg border border-border bg-background px-2.5 text-[12.5px] font-semibold"
          />
          <span className="text-muted-foreground">Bs / USD</span>
          <Button type="button" variant="outline" onClick={() => sincronizarBcv(false)} disabled={actualizandoBcv} className="h-8 px-2.5 text-[11.5px]">
            <RefreshCw className={cn("h-3 w-3", actualizandoBcv && "animate-spin")} /> {actualizandoBcv ? "Consultando…" : "Actualizar BCV"}
          </Button>
          <Button type="button" variant="outline" onClick={guardarTasa} className="h-8 px-2.5 text-[11.5px]">
            Guardar tasa
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">Cada cobro guarda la tasa exacta usada ese día.</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { id: "movimientos", label: "Ingresos y egresos (USD/Bs)", icon: Wallet },
          {
            id: "inventario",
            label: ctx.esSpa ? "Inventario e Insumos" : "Inventario, vacunas y descartables",
            icon: Package,
          },
          {
            id: "tarifario",
            label: ctx.esSpa ? "Precios de procedimientos Spa" : "Precios y tratamientos editables",
            icon: Tag,
          },
          { id: "paquetes", label: "Paquetes, Membresías y Gift Cards", icon: Wallet },
          ...(!ctx.esSpa ? [{ id: "seguros", label: "Seguros HCM y Comisiones", icon: ShieldCheck }] : []),
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition-all",
              tab === t.id ? "bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "movimientos" && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Ingresos totales", valor: ingresos, icon: ArrowUpRight, tono: "text-emerald-600" },
              { label: "Pendiente por cobrar", valor: pendientesCobro, icon: Clock, tono: "text-amber-600" },
              { label: "En crédito", valor: enCredito, icon: CreditCard, tono: "text-violet-600" },
              { label: "Balance neto", valor: balance, icon: Wallet, tono: balance >= 0 ? "text-primary" : "text-destructive" },
            ].map((k) => (
              <div key={k.label} className="surface p-4">
                <div className="flex items-center justify-between">
                  <p className="field-label">{k.label}</p>
                  <k.icon className={cn("h-4 w-4", k.tono)} />
                </div>
                <p className={cn("mt-1 font-heading text-2xl font-semibold", k.tono)}>${money(k.valor)}</p>
                <p className="text-[11px] text-muted-foreground">Bs {money(k.valor * (Number(tasaDia) || 1))}</p>
              </div>
            ))}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            {[
              { id: "", label: "Todos" },
              { id: "Ingreso", label: "Ingresos" },
              { id: "Egreso", label: "Egresos" },
              { id: "Pendiente", label: "Pendientes por cobrar" },
              { id: "Crédito", label: "Créditos" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTipo(f.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all",
                  tipo === f.id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {cargando ? (
            <div className="h-40 animate-pulse rounded-2xl bg-secondary/60" />
          ) : visibles.length === 0 ? (
            <div className="surface flex flex-col items-center gap-2 px-4 py-14 text-center">
              <Wallet className="h-7 w-7 text-muted-foreground/50" />
              <p className="text-[13px] font-medium">Sin movimientos registrados</p>
              <p className="text-[12px] text-muted-foreground">Registre una sesión o un movimiento con “Nuevo movimiento”.</p>
            </div>
          ) : (
            <div className="surface divide-y divide-border">
              {visibles.map((m) => {
                const esIngreso = m.tipo === "Ingreso";
                const estadoPago = m.estado_pago || "Pagado";
                return (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <button type="button" onClick={() => setDetalle(m)} className="min-w-0 flex-1 text-left hover:opacity-70" title="Ver detalle">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold">
                          {m.concepto || m.categoria}
                          {m.cantidad > 1 ? ` (×${m.cantidad})` : ""}
                        </p>
                        {esIngreso && (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              estadoPago === "Pagado"
                                ? "bg-emerald-500/15 text-emerald-700"
                                : estadoPago === "Crédito"
                                  ? "bg-violet-500/15 text-violet-700"
                                  : "bg-amber-500/15 text-amber-700"
                            )}
                          >
                            {estadoPago}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {fmtFecha(m.fecha)} · {m.categoria}
                        {m.area ? ` · ${m.area}` : ""} · {m.metodo_pago || "Efectivo"}
                        {m.referencia_pago ? ` (Ref: ${m.referencia_pago})` : ""}
                        {m.tasa_cambio ? ` · Tasa Bs ${money(m.tasa_cambio)}` : ""}
                        {m.paciente_nombre ? ` · ${m.paciente_nombre}` : ""}
                        {m.medico_nombre ? ` · ${m.medico_nombre}` : ""}
                        {m.lote ? ` · Lote ${m.lote}` : ""}
                      </p>
                    </button>
                    <div className="flex items-center gap-2">
                      {esIngreso && (
                        <button
                          type="button"
                          onClick={() => abrirCobro(m)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-secondary"
                        >
                          <CheckCircle2 className="h-3 w-3 text-primary" />
                          {estadoPago === "Pagado" ? "Pago / Editar" : "Registrar cobro"}
                        </button>
                      )}
                      <div className="text-right">
                        <span className={cn("block font-heading text-[15px] font-semibold", esIngreso ? "text-emerald-600" : "text-destructive")}>
                          {esIngreso ? "+" : "−"}${money(m.monto)}
                        </span>
                        <span className="block text-[10.5px] text-muted-foreground">
                          Bs {money(m.monto_bs || Number(m.monto || 0) * (Number(m.tasa_cambio) || Number(tasaDia) || 1))}
                        </span>
                      </div>
                      <button
                        onClick={() => eliminar(m)}
                        className="rounded-md p-1 text-destructive hover:bg-destructive/10"
                        title="Eliminar movimiento"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "inventario" && <InventarioTab onMovimientoCreado={cargar} esSpa={ctx.esSpa} />}
      {tab === "tarifario" && <TarifarioTab esSpa={ctx.esSpa} esNutricion={ctx.esNutricion} />}
      {tab === "paquetes" && <PaquetesMembresiasTab tasaDia={Number(tasaDia) || 52} />}
      {!ctx.esSpa && tab === "seguros" && <SegurosComisionesTab movimientos={movimientos} tasaDia={Number(tasaDia) || 52} />}

      {nuevo && <MovimientoForm onOpenChange={setNuevo} onSaved={cargar} usuario={user} tasaDia={Number(tasaDia) || 52} />}
      {detalle && <DetalleMovimiento movimiento={detalle} open={!!detalle} onClose={() => setDetalle(null)} />}

      <Dialog open={!!cobroItem} onOpenChange={(v) => !v && setCobroItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar cobro / estado de pago</DialogTitle>
          </DialogHeader>
          {cobroItem && (
            <form onSubmit={guardarCobro} className="space-y-3">
              <div className="rounded-xl border border-border bg-secondary/30 p-3 text-[12px]">
                <p className="font-semibold text-foreground">{cobroItem.concepto || cobroItem.categoria}</p>
                <p className="text-muted-foreground">
                  Monto: <strong className="text-primary">${money(cobroItem.monto)}</strong> ·{" "}
                  Bs {money(Number(cobroItem.monto || 0) * (Number(tasaDia) || 1))} (Tasa BCV {money(tasaDia)})
                </p>
              </div>
              <Field label="Estado del pago">
                <Select value={cobroEstado} onChange={(e) => setCobroEstado(e.target.value)}>
                  <option value="Pagado">Pagado</option>
                  <option value="Pendiente">Pendiente por cobrar</option>
                  <option value="Crédito">Crédito / Abono pendiente</option>
                </Select>
              </Field>
              {cobroEstado !== "Pendiente" && (
                <>
                  <Field label="Forma de pago">
                    <Select value={cobroMetodo} onChange={(e) => setCobroMetodo(e.target.value)}>
                      <option value="Efectivo ($)">Efectivo ($)</option>
                      <option value="Efectivo (Bs)">Efectivo (Bs)</option>
                      <option value="Pago Móvil">Pago Móvil</option>
                      <option value="Zelle">Zelle</option>
                      <option value="Binance">Binance</option>
                      <option value="Punto de Venta">Punto de Venta</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Paquete / Créditos">Paquete / Créditos</option>
                    </Select>
                  </Field>
                  <Field label="Referencia / Teléfono (opcional)" hint="Ej. últimos 4-6 dígitos o teléfono de Pago Móvil">
                    <TextInput
                      value={cobroRef}
                      onChange={(e) => setCobroRef(e.target.value)}
                      placeholder="Ref. 123456 · 0412-0000000"
                    />
                  </Field>
                </>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setCobroItem(null)}>Cancelar</Button>
                <Button type="submit">Guardar cobro</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
