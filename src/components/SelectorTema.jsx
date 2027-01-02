import { Check } from "lucide-react";
import { TEMAS } from "@/lib/temas";

export default function SelectorTema({ valor, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {TEMAS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t)}
          className={`rounded-xl border p-2 text-left ${valor === t.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
        >
          <span className="mb-1.5 flex h-9 overflow-hidden rounded-lg border border-border" style={{ backgroundColor: `hsl(${t.vars["--background"]})` }}>
            <span className="w-1/4" style={{ backgroundColor: t.menu["--card"] ? `hsl(${t.menu["--card"]})` : "#fff" }} />
            <span className="m-1.5 flex-1 rounded" style={{ backgroundColor: `hsl(${t.vars["--card"]})` }} />
            <span className="my-1.5 mr-1 w-3 rounded" style={{ backgroundColor: t.p }} />
            <span className="my-1.5 mr-1.5 w-3 rounded" style={{ backgroundColor: t.s }} />
          </span>
          <span className="flex items-center gap-1 text-[11px] font-semibold">
            {valor === t.id && <Check className="h-3 w-3" />}
            {t.nombre}
          </span>
        </button>
      ))}
    </div>
  );
}
