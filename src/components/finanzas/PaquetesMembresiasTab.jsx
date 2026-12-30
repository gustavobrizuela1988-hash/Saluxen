import { useEffect, useState } from "react";
import { ArrowRightLeft, Gift, Layers, PauseCircle, PlayCircle, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { catalogo } from "@/lib/catalogo";
import { conCentro, filtroCentro } from "@/lib/centroActual";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { money, toISODate } from "@/lib/clinica";

export default function PaquetesMembresiasTab({ tasaDia = 52 }) {
  const [paquetes, setPaquetes] = useState([]);
  const [membresias, setMembresias] = useState([]);
  const [gifts, setGifts] = useState([]);
  const [pacientes, setPacientes] = useState([]);

  const [formPaq, setFormPaq] = useState({ paciente_id: "", nombre_paquete: "", sesiones_totales: "8", precio: "280", vence: "" });
  const [formMem, setFormMem] = useState({ paciente_id: "", nombre: "Membresía Wellness", creditos: "12", creditos_por_sesion: "3", precio: "150", vence: "" });
  const [formGift, setFormGift] = useState({ codigo: `GIFT-${Math.floor(1000 + Math.random() * 9000)}`, comprador: "", beneficiario: "", monto: "50", vence: "" });
  const [ventaCasa, setVentaCasa] = useState({ paciente_id: "", producto: "", monto: "35", moneda: "USD" });

  const cargar = async () => {
    const f = await filtroCentro();
    const [p, m, g, pacs] = await Promise.all([
      base44.entities.PaqueteCliente.filter(f, { limit: 100 }),
      base44.entities.Membresia.filter(f, { limit: 100 }),
      base44.entities.GiftCard.filter(f, { limit: 100 }),
      catalogo.pacientes(),
    ]);
    setPaquetes(p?.items || []);
    setMembresias(m?.items || []);
    setGifts(g?.items || []);
    setPacientes(pacs || []);
  };

  useEffect(() => {
    cargar();
  }, []);

  const crearPaquete = async (e) => {
    e.preventDefault();
    const pac = pacientes.find((x) => x.id === formPaq.paciente_id);
    if (!pac || !formPaq.nombre_paquete.trim()) return;
    const tot = Math.max(1, Number(formPaq.sesiones_totales || 1));
    const precio = Number(formPaq.precio || 0);
    const creado = await base44.entities.PaqueteCliente.create(
      await conCentro({
        paciente_id: pac.id,
        paciente_nombre: pac.nombre_completo,
        nombre_paquete: formPaq.nombre_paquete.trim(),
        sesiones_totales: tot,
        sesiones_consumidas: 0,
        sesiones_restantes: tot,
        precio,
        vence: formPaq.vence,
        estado: "Activo",
      })
    );
    if (precio > 0) {
      await base44.entities.Movimiento.create(
        await conCentro({
          fecha: toISODate(new Date()),
          tipo: "Ingreso",
          categoria: "Paquete de sesiones",
          concepto: `${formPaq.nombre_paquete} (${tot} ses.) · ${pac.nombre_completo}`,
          monto: precio,
          paciente_nombre: pac.nombre_completo,
        })
      );
    }
    setPaquetes((p) => [creado, ...p]);
    setFormPaq({ paciente_id: "", nombre_paquete: "", sesiones_totales: "8", precio: "280", vence: "" });
    toast.success("Paquete asignado y cobro registrado.");
  };

  const cederSesion = async (paq) => {
    const nuevoPacId = window.prompt("Ingresa el nombre del paciente receptor para ceder 1 sesión:");
    if (!nuevoPacId) return;
    if (Number(paq.sesiones_restantes || 0) <= 0) return;
    const consumidas = Number(paq.sesiones_consumidas || 0) + 1;
    const restantes = Math.max(0, Number(paq.sesiones_totales || 0) - consumidas);
    await base44.entities.PaqueteCliente.update(paq.id, {
      sesiones_consumidas: consumidas,
      sesiones_restantes: restantes,
      ultima_cesion: `1 sesión cedida a ${nuevoPacId}`,
    });
    cargar();
    toast.success(`1 sesión cedida a ${nuevoPacId}.`);
  };

  const crearMembresia = async (e) => {
    e.preventDefault();
    const pac = pacientes.find((x) => x.id === formMem.paciente_id);
    if (!pac) return;
    const creado = await base44.entities.Membresia.create(
      await conCentro({
        paciente_id: pac.id,
        paciente_nombre: pac.nombre_completo,
        nombre: formMem.nombre,
        creditos_totales: Number(formMem.creditos || 0),
        creditos_restantes: Number(formMem.creditos || 0),
        creditos_por_sesion: Number(formMem.creditos_por_sesion || 3),
        precio: Number(formMem.precio || 0),
        vence: formMem.vence,
        congelada: false,
      })
    );
    setMembresias((p) => [creado, ...p]);
    toast.success("Membresía activada.");
  };

  const toggleCongelar = async (m) => {
    const congelada = !m.congelada;
    await base44.entities.Membresia.update(m.id, { congelada });
    setMembresias((p) => p.map((x) => (x.id === m.id ? { ...x, congelada } : x)));
    toast.success(congelada ? "Membresía congelada." : "Membresía reactivada.");
  };

  const crearGift = async (e) => {
    e.preventDefault();
    const creado = await base44.entities.GiftCard.create(
      await conCentro({ ...formGift, monto: Number(formGift.monto || 0), saldo: Number(formGift.monto || 0), estado: "Activa" })
    );
    setGifts((p) => [creado, ...p]);
    setFormGift({ codigo: `GIFT-${Math.floor(1000 + Math.random() * 9000)}`, comprador: "", beneficiario: "", monto: "50", vence: "" });
    toast.success("Gift Card emitida.");
  };

  const registrarVentaCasa = async (e) => {
    e.preventDefault();
    const pac = pacientes.find((x) => x.id === ventaCasa.paciente_id);
    if (!ventaCasa.producto.trim()) return;
    const montoUsd = ventaCasa.moneda === "Bs" ? Number((Number(ventaCasa.monto || 0) / Number(tasaDia || 52)).toFixed(2)) : Number(ventaCasa.monto || 0);
    await base44.entities.Movimiento.create(
      await conCentro({
        fecha: toISODate(new Date()),
        tipo: "Ingreso",
        categoria: "Producto uso en casa",
        concepto: `${ventaCasa.producto} · ${pac?.nombre_completo || "Cliente"}`,
        monto: montoUsd,
        moneda: ventaCasa.moneda,
        tasa: ventaCasa.moneda === "Bs" ? Number(tasaDia) : "",
        paciente_nombre: pac?.nombre_completo || "",
      })
    );
    setVentaCasa({ paciente_id: "", producto: "", monto: "35", moneda: "USD" });
    toast.success("Venta de producto registrada en caja.");
  };

  return (
    <div className="space-y-5">
      {/* Paquetes de sesiones */}
      <section className="surface p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold"><Layers className="h-4 w-4 text-primary" /> Paquetes de Sesiones</h3>
        <form onSubmit={crearPaquete} className="grid gap-2 sm:grid-cols-5 items-end">
          <Field label="Paciente">
            <Select value={formPaq.paciente_id} onChange={(e) => setFormPaq((f) => ({ ...f, paciente_id: e.target.value }))} required>
              <option value="">Seleccione…</option>
              {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nombre_completo}</option>)}
            </Select>
          </Field>
          <Field label="Nombre del paquete"><TextInput value={formPaq.nombre_paquete} onChange={(e) => setFormPaq((f) => ({ ...f, nombre_paquete: e.target.value }))} placeholder="8 Drenajes Post-op" required /></Field>
          <Field label="Sesiones / Precio $">
            <div className="grid grid-cols-2 gap-1">
              <TextInput type="number" min="1" value={formPaq.sesiones_totales} onChange={(e) => setFormPaq((f) => ({ ...f, sesiones_totales: e.target.value }))} />
              <TextInput type="number" min="0" value={formPaq.precio} onChange={(e) => setFormPaq((f) => ({ ...f, precio: e.target.value }))} />
            </div>
          </Field>
          <Field label="Vence"><TextInput type="date" value={formPaq.vence} onChange={(e) => setFormPaq((f) => ({ ...f, vence: e.target.value }))} /></Field>
          <Button type="submit"><Plus className="h-3.5 w-3.5" /> Crear paquete</Button>
        </form>
        <div className="grid gap-2 sm:grid-cols-2">
          {paquetes.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-[12px]">
              <div>
                <p className="font-semibold">{p.nombre_paquete} · <span className="text-primary">{p.paciente_nombre}</span></p>
                <p className="text-[11px] text-muted-foreground">
                  Consumidas: {p.sesiones_consumidas || 0} · Restantes: <strong>{p.sesiones_restantes ?? p.sesiones_totales}</strong>/{p.sesiones_totales}
                  {p.vence ? ` · Vence ${p.vence}` : ""}
                </p>
                {p.ultima_cesion && <p className="text-[10.5px] text-amber-700">{p.ultima_cesion}</p>}
              </div>
              <button type="button" onClick={() => cederSesion(p)} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-secondary">
                <ArrowRightLeft className="h-3 w-3" /> Ceder
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Membresías con créditos y congelamiento */}
      <section className="surface p-4 space-y-3">
        <h3 className="text-[14px] font-semibold">Membresías con Créditos y Congelamiento</h3>
        <form onSubmit={crearMembresia} className="grid gap-2 sm:grid-cols-5 items-end">
          <Field label="Paciente">
            <Select value={formMem.paciente_id} onChange={(e) => setFormMem((f) => ({ ...f, paciente_id: e.target.value }))} required>
              <option value="">Seleccione…</option>
              {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nombre_completo}</option>)}
            </Select>
          </Field>
          <Field label="Plan / Membresía"><TextInput value={formMem.nombre} onChange={(e) => setFormMem((f) => ({ ...f, nombre: e.target.value }))} /></Field>
          <Field label="Créditos / Créd.xSesión">
            <div className="grid grid-cols-2 gap-1">
              <TextInput type="number" value={formMem.creditos} onChange={(e) => setFormMem((f) => ({ ...f, creditos: e.target.value }))} />
              <TextInput type="number" value={formMem.creditos_por_sesion} onChange={(e) => setFormMem((f) => ({ ...f, creditos_por_sesion: e.target.value }))} />
            </div>
          </Field>
          <Field label="Vence"><TextInput type="date" value={formMem.vence} onChange={(e) => setFormMem((f) => ({ ...f, vence: e.target.value }))} /></Field>
          <Button type="submit"><Plus className="h-3.5 w-3.5" /> Activar</Button>
        </form>
        <div className="grid gap-2 sm:grid-cols-2">
          {membresias.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-[12px]">
              <div>
                <p className="font-semibold">{m.nombre} · {m.paciente_nombre}</p>
                <p className="text-[11px] text-muted-foreground">
                  Créditos: {m.creditos_restantes}/{m.creditos_totales} (1 sesión = {m.creditos_por_sesion} créd.) {m.congelada ? "· CONGELADA" : ""}
                </p>
              </div>
              <button type="button" onClick={() => toggleCongelar(m)} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-secondary">
                {m.congelada ? <PlayCircle className="h-3.5 w-3.5 text-emerald-600" /> : <PauseCircle className="h-3.5 w-3.5 text-amber-600" />}
                {m.congelada ? "Reactivar" : "Congelar"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Gift Cards y Productos en casa */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-4 space-y-3">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><Gift className="h-4 w-4 text-primary" /> Gift Cards</h3>
          <form onSubmit={crearGift} className="grid gap-2 sm:grid-cols-3 items-end">
            <Field label="Código"><TextInput value={formGift.codigo} onChange={(e) => setFormGift((g) => ({ ...g, codigo: e.target.value }))} /></Field>
            <Field label="Beneficiario"><TextInput value={formGift.beneficiario} onChange={(e) => setFormGift((g) => ({ ...g, beneficiario: e.target.value }))} required /></Field>
            <Field label="Monto ($)"><TextInput type="number" value={formGift.monto} onChange={(e) => setFormGift((g) => ({ ...g, monto: e.target.value }))} /></Field>
            <div className="sm:col-span-3 flex justify-end"><Button type="submit">Emitir Gift Card</Button></div>
          </form>
          {gifts.map((g) => (
            <div key={g.id} className="flex justify-between rounded-lg border border-border px-3 py-2 text-[11.5px]">
              <span><strong>{g.codigo}</strong> · Para {g.beneficiario}</span>
              <span className="font-bold text-primary">Saldo ${money(g.saldo)}</span>
            </div>
          ))}
        </section>

        <section className="surface p-4 space-y-3">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><ShoppingBag className="h-4 w-4 text-primary" /> Venta de Productos (Uso en casa)</h3>
          <form onSubmit={registrarVentaCasa} className="grid gap-2 sm:grid-cols-3 items-end">
            <Field label="Paciente">
              <Select value={ventaCasa.paciente_id} onChange={(e) => setVentaCasa((v) => ({ ...v, paciente_id: e.target.value }))}>
                <option value="">Mostrador</option>
                {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nombre_completo}</option>)}
              </Select>
            </Field>
            <Field label="Producto"><TextInput value={ventaCasa.producto} onChange={(e) => setVentaCasa((v) => ({ ...v, producto: e.target.value }))} placeholder="Protector solar / Sérum" required /></Field>
            <Field label="Monto / Moneda">
              <div className="grid grid-cols-2 gap-1">
                <TextInput type="number" value={ventaCasa.monto} onChange={(e) => setVentaCasa((v) => ({ ...v, monto: e.target.value }))} />
                <Select value={ventaCasa.moneda} onChange={(e) => setVentaCasa((v) => ({ ...v, moneda: e.target.value }))}><option>USD</option><option>Bs</option></Select>
              </div>
            </Field>
            <div className="sm:col-span-3 flex justify-end"><Button type="submit">Registrar venta</Button></div>
          </form>
        </section>
      </div>
    </div>
  );
}
