import { especialidadesDelCentro } from "@/lib/especialidades";

export function obtenerContextoPanel({ user, centro }) {
  const espUsuario = String(user?.especialidad || "").trim();
  const cargo = String(user?.cargo || "");
  const espCentro = especialidadesDelCentro(centro);
  const tipoCentro = String(centro?.tipo || "").toLowerCase();

  const esNutriUsuario = /nutrici/i.test(espUsuario) || /nutricionista/i.test(cargo);

  const centroEsSoloNutri =
    tipoCentro.includes("nutri") ||
    (espCentro.length > 0 && espCentro.every((e) => /nutrici/i.test(e)));

  const centroTieneNutri =
    centroEsSoloNutri || Boolean(centro?.todas_especialidades) || espCentro.some((e) => /nutrici/i.test(e));

  const modo = esNutriUsuario
    ? "nutricion"
    : espUsuario
      ? "especialidad"
      : centroEsSoloNutri
        ? "nutricion"
        : "clinica";

  return {
    modo,
    especialidadActiva: espUsuario || (centroEsSoloNutri ? "Nutrición" : ""),
    esNutricion: modo === "nutricion",
    mostrarTabNutricion: modo === "nutricion" || (modo === "clinica" && centroTieneNutri),
  };
}
