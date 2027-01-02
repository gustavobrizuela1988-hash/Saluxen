// Temas completos del CRM: fondo, tarjetas, textos, menú y colores.
const claro = (h, fondo = "98%") => ({
  "--background": `${h} 28% ${fondo}`, "--card": "0 0% 100%", "--popover": "0 0% 100%",
  "--foreground": `${h} 40% 12%`, "--card-foreground": `${h} 40% 12%`, "--popover-foreground": `${h} 40% 12%`,
  "--secondary": `${h} 32% 95%`, "--secondary-foreground": `${h} 50% 18%`,
  "--muted": `${h} 20% 96%`, "--muted-foreground": `${h} 10% 42%`,
  "--accent": `${h} 46% 92%`, "--accent-foreground": `${h} 55% 20%`,
  "--border": `${h} 22% 89%`, "--input": `${h} 22% 89%`,
  "--sidebar-background": "0 0% 100%", "--sidebar-foreground": `${h} 30% 20%`,
  "--sidebar-accent": `${h} 38% 95%`, "--sidebar-accent-foreground": `${h} 55% 18%`, "--sidebar-border": `${h} 22% 91%`,
});

const oscuro = {
  "--background": "215 28% 9%", "--card": "215 24% 13%", "--popover": "215 24% 13%",
  "--foreground": "210 30% 94%", "--card-foreground": "210 30% 94%", "--popover-foreground": "210 30% 94%",
  "--secondary": "215 20% 19%", "--secondary-foreground": "210 30% 92%",
  "--muted": "215 20% 18%", "--muted-foreground": "213 15% 68%",
  "--accent": "215 24% 22%", "--accent-foreground": "210 30% 94%",
  "--border": "215 18% 24%", "--input": "215 18% 26%",
  "--sidebar-background": "215 24% 13%", "--sidebar-foreground": "210 25% 86%",
  "--sidebar-accent": "215 20% 20%", "--sidebar-accent-foreground": "210 30% 96%", "--sidebar-border": "215 18% 22%",
};

// Colores propios del menú lateral (se aplican solo dentro del menú).
const menuColor = (fondo, activo, textoActivo = "0 0% 100%") => {
  const [h, sat] = fondo.split(" ");
  return {
    "--card": fondo, "--foreground": "0 0% 97%", "--card-foreground": "0 0% 97%",
    "--muted-foreground": `${h} 22% 76%`, "--secondary": `${h} ${sat} 26%`, "--border": `${h} ${sat} 27%`,
    "--primary": activo, "--primary-foreground": textoActivo, "--ring": activo,
  };
};

const tema = (id, nombre, p, s, h, fondo, menu) => ({
  id, nombre, p, s, menu,
  vars: { ...claro(h), "--background": fondo },
});

export const TEMAS = [
  { id: "blanco", nombre: "Blanco Clínico", p: "#12736b", s: "#c8963e", menu: {}, vars: claro(180) },
  tema("claro", "Esmeralda", "#0f766e", "#d4a24c", 172, "168 38% 93%", menuColor("178 55% 14%", "165 70% 42%", "180 60% 8%")),
  tema("azul", "Azul Corporativo", "#1d4ed8", "#0ea5e9", 214, "214 55% 93%", menuColor("222 55% 16%", "214 90% 56%")),
  tema("menta", "Verde Salud", "#15803d", "#ca8a04", 142, "135 35% 92%", menuColor("150 48% 15%", "135 60% 45%", "150 60% 8%")),
  tema("lavanda", "Violeta Ejecutivo", "#6d28d9", "#db2777", 258, "258 50% 94%", menuColor("260 48% 19%", "262 80% 64%")),
  tema("marfil", "Marfil y Borgoña", "#9f1239", "#b45309", 30, "36 46% 91%", menuColor("343 55% 19%", "36 75% 58%", "343 55% 12%")),
  tema("grafito", "Grafito", "#334155", "#0d9488", 215, "215 20% 91%", menuColor("218 24% 15%", "174 65% 42%", "218 30% 8%")),
  { id: "noche", nombre: "Noche (oscuro)", p: "#14a89a", s: "#e0ac52", oscuro: true, vars: oscuro,
    menu: menuColor("218 35% 6%", "174 72% 40%", "218 35% 6%") },
];

export const temaPorId = (id) => TEMAS.find((t) => t.id === id);

// Se aplica al documento completo para que también cambien ventanas y listas.
export function aplicarTema(tema, primario, secundario) {
  const raiz = document.documentElement;
  const vars = {
    ...(tema?.vars || {}),
    ...(primario ? { "--primary": primario, "--ring": primario, "--sidebar-primary": primario } : {}),
    ...(secundario ? { "--gold": secundario } : {}),
  };
  Object.entries(vars).forEach(([k, v]) => raiz.style.setProperty(k, v));
  raiz.style.colorScheme = tema?.oscuro ? "dark" : "light";
  document.body.style.backgroundImage = tema && tema.id !== "blanco" ? "none" : "";
  return () => {
    Object.keys(vars).forEach((k) => raiz.style.removeProperty(k));
    raiz.style.colorScheme = "";
    document.body.style.backgroundImage = "";
  };
}
