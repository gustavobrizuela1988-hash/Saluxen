import { rutaPermitida } from "@/lib/alcance";
import { useEffect, useState } from "react";
import { aplicarTema, temaPorId } from "@/lib/temas";
import { hexAHsl } from "@/lib/clinica";
import { Outlet, useNavigate, useLocation } from "@tanstack/react-router";
import { Menu, ShieldCheck, X } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import BrandMark from "@/components/BrandMark";
import DrHelpWidget from "@/components/DrHelpWidget";
import useCentroActivo from "@/hooks/useCentroActivo";
import useMarca from "@/hooks/useMarca";
import { centroOperacion, salirDelCentro } from "@/lib/centroActual";
import { invalidarCatalogo } from "@/lib/catalogo";

export default function Layout() {
  const { pathname } = useLocation();
  const { user, features } = useCentroActivo();
  const [open, setOpen] = useState(false);
  const { centro, esPropietario } = useCentroActivo();
  const { marca, primario, secundario } = useMarca();
  const navigate = useNavigate();
  const operacion = esPropietario ? centroOperacion() : null;

  const nombreMarca = marca?.nombre_comercial || marca?.nombre_centro || "CRM Clínico Integral";

  // El tema del centro manda; si no eligió ninguno, se usa el de la plataforma.
  const [temaPlataforma, setTemaPlataforma] = useState("");
  useEffect(() => {
    const cargar = () =>
      fetch("/api/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "tema_plataforma" }) })
        .then((r) => r.json())
        .then((d) => setTemaPlataforma(d?.tema || ""))
        .catch(() => {});
    cargar();
    window.addEventListener("medicapp:saas-cambio", cargar);
    return () => window.removeEventListener("medicapp:saas-cambio", cargar);
  }, []);

  // Fuera de un centro, el propietario no hereda la marca de ningún cliente.
  const usaCentro = !esPropietario || Boolean(operacion);
  const temaCentro = usaCentro ? marca?.tema_fondo : "";
  const colorPropio = usaCentro && Boolean(temaCentro || marca?.color_primario);
  const tema = temaPorId(temaCentro || temaPlataforma || "blanco") || temaPorId("blanco");
  const colorP = (colorPropio && primario) || hexAHsl(tema.p);
  const colorS = (colorPropio && secundario) || hexAHsl(tema.s);
  useEffect(() => aplicarTema(tema, colorP, colorS), [tema, colorP, colorS]);

  const volverAlPanel = () => {
    salirDelCentro();
    invalidarCatalogo();
    navigate({ to: "/plataforma" });
  };

  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside style={tema.menu} className="no-print hidden border-r border-border bg-card text-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside style={tema.menu} className="absolute left-0 top-0 flex h-full w-72 flex-col bg-card text-foreground shadow-2xl">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1 overflow-x-hidden">
        {operacion && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-gold/40 bg-gold/10 px-4 py-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Viendo el CRM como usuario de {operacion.nombre || centro?.nombre || "el centro"} · solo datos de este centro
            </span>
            <button
              onClick={volverAlPanel}
              className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold transition-colors hover:bg-secondary"
            >
              Volver al panel
            </button>
          </div>
        )}

        <header className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            {marca?.logo_url ? (
              <img src={marca.logo_url} alt={nombreMarca} className="h-9 w-9 rounded-lg object-contain" />
            ) : (
              <BrandMark className="h-9 w-9" />
            )}
            <div>
              <p className="font-heading text-[12.5px] font-semibold leading-none">{nombreMarca}</p>
              <p className="text-[10px] text-muted-foreground">{centro?.nombre || (esPropietario ? "Plataforma" : "CRM clínico")}</p>
            </div>
          </div>
          <button
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
            className="rounded-lg border border-border p-2 text-foreground"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-3.5 py-5 sm:px-8 lg:px-10 lg:py-10">
          {rutaPermitida(pathname, user, features) ? <Outlet /> : <p className="p-8 text-center text-[13px]">No tienes permiso para ver esta sección.</p>}
        </main>
      </div>
      <DrHelpWidget />
    </div>
  );
}
