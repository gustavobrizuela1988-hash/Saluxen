import { especialidadesDelCentro } from "@/lib/especialidades";

export function obtenerContextoPanel({ user, centro }) {
  const espUsuario = String(user?.especialidad || "").trim();
  const cargo = String(user?.cargo || "");
  const espCentro = especialidadesDelCentro(centro);
  const tipoCentro = String(centro?.tipo || "").toLowerCase();

  // Si el usuario tiene una especialidad asignada (y no es solo admin general sin especialidad),
  // su panel se adapta 100% a esa especialidad.
  const esSpaUsuario =
    /spa|est[eé]tica|cosmiat|masoterap/i.test(espUsuario) ||
    /cosmiatra|masoterapeuta|esteticista/i.test(cargo);
  const esNutriUsuario = /nutrici/i.test(espUsuario) || /nutricionista/i.test(cargo);

  const centroEsSoloSpa =
    tipoCentro.includes("spa") ||
    tipoCentro.includes("estét") ||
    (espCentro.length > 0 && espCentro.every((e) => /spa|est[eé]tica/i.test(e)));

  const centroEsSoloNutri =
    tipoCentro.includes("nutri") ||
    (espCentro.length > 0 && espCentro.every((e) => /nutrici/i.test(e)));

  const centroTieneSpa =
    centroEsSoloSpa || Boolean(centro?.todas_especialidades) || espCentro.some((e) => /spa|est[eé]tica/i.test(e));

  const centroTieneNutri =
    centroEsSoloNutri || Boolean(centro?.todas_especialidades) || espCentro.some((e) => /nutrici/i.test(e));

  const modo = esSpaUsuario
    ? "spa"
    : esNutriUsuario
      ? "nutricion"
      : espUsuario
        ? "especialidad"
        : centroEsSoloSpa
          ? "spa"
          : centroEsSoloNutri
            ? "nutricion"
            : "clinica";

  return {
    modo,
    especialidadActiva: espUsuario || (centroEsSoloSpa ? "Spa / Centro de Estética" : centroEsSoloNutri ? "Nutrición" : ""),
    esSpa: modo === "spa",
    esNutricion: modo === "nutricion",
    mostrarTabSpa: modo === "spa" || (modo === "clinica" && centroTieneSpa),
    mostrarTabNutricion: modo === "nutricion" || (modo === "clinica" && centroTieneNutri),
  };
}
