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

export const TEMAS = [
  { id: "claro", nombre: "Esmeralda Clínica", p: "#12736b", s: "#c8963e", vars: claro(180) },
  { id: "azul", nombre: "Azul Corporativo", p: "#1d4ed8", s: "#0ea5e9", vars: claro(214, "97%") },
  { id: "menta", nombre: "Verde Salud", p: "#15803d", s: "#ca8a04", vars: claro(150, "96%") },
  { id: "lavanda", nombre: "Violeta Ejecutivo", p: "#6d28d9", s: "#db2777", vars: claro(258, "97%") },
  { id: "marfil", nombre: "Marfil y Borgoña", p: "#9f1239", s: "#b45309", vars: claro(30, "96%") },
  { id: "grafito", nombre: "Grafito Minimal", p: "#334155", s: "#0d9488", vars: claro(215, "97%") },
  { id: "noche", nombre: "Noche (oscuro)", p: "#14a89a", s: "#e0ac52", oscuro: true, vars: oscuro },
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
  document.body.style.backgroundImage = tema && tema.id !== "claro" ? "none" : "";
  return () => {
    Object.keys(vars).forEach((k) => raiz.style.removeProperty(k));
    raiz.style.colorScheme = "";
    document.body.style.backgroundImage = "";
  };
}
