import { Lock } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthLink } from "@/components/auth/parts";
import { safeReturnTo } from "@/lib/authReturnTo";

export function RegisterPage() {
  const returnTo = safeReturnTo();
  return (
    <AuthLayout
      icon={Lock}
      title="Registro deshabilitado"
      subtitle="Saluxen requiere invitación del administrador"
    >
      <p className="text-center text-sm text-muted-foreground">
        Por seguridad clínica, el registro público está deshabilitado. Pide al propietario o administrador de tu centro que cree tu usuario.
      </p>
      <div className="mt-6 text-center">
        <AuthLink to="/login" returnTo={returnTo} className="text-sm font-semibold text-primary hover:underline">
          Volver a iniciar sesión
        </AuthLink>
      </div>
    </AuthLayout>
  );
}
