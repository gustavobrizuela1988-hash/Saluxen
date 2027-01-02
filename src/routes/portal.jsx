import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/portal")({
  ssr: false,
  component: PortalDesactivado,
});

function PortalDesactivado() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <ShieldCheck className="mb-3 h-10 w-10 text-primary" />
      <h1 className="text-xl font-semibold">Portal de consulta por cédula desactivado</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Por protección de datos clínicos, el acceso público por cédula está deshabilitado. Puedes agendar una cita en línea o iniciar sesión si eres personal autorizado.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link to="/agendar" className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
          Agendar cita 24/7
        </Link>
        <Link to="/login" className="rounded-lg border border-border px-4 py-2 text-xs font-semibold">
          Iniciar sesión
        </Link>
      </div>
    </div>
  );
}
