import { useEffect, useState } from "react";
import { Check, KeyRound, Pencil, Power, Trash2, UserMinus, UserPlus } from "lucide-react";
import { eliminarUsuarioPorId } from "@/lib/eliminacion";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button, Field, Select, TextInput } from "@/components/forms/FormField";
import { PasswordInput } from "@/components/ui/password-input";
import CambiarClaveDialog from "@/components/auth/CambiarClaveDialog";
import { base44 } from "@/api/base44Client";
import { actualizarUsuarioCentro, asignarCentroAUsuario, crearUsuarioCentro } from "@/lib/plataforma-fns";
import { limpiarCentroCache } from "@/lib/centroActual";
import { CARGOS, FEATURES, featuresDe, permisosPorCargo } from "@/lib/modulos";
import { ESPECIALIDADES_BASE } from "@/lib/especialidades";

// El propietario crea y administra las cuentas de un centro cliente:
// nombre, correo, cargo y código MPPS del profesional.
export default function AccesoCentroDialog({ open, onOpenChange, centro }) {
  const [usuarios, setUsuarios] = useState([]);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [cargo, setCargo] = useState("Administrador");
  const [especialidad, setEspecialidad] = useState("");
  const [permisos, setPermisos] = useState(() => permisosPorCargo("Administrador", centro?.modulo));
  const [mpps, setMpps] = useState("");
  const [elegido, setElegido] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [claveTarget, setClaveTarget] = useState(null);
  const [editPermisosUser, setEditPermisosUser] = useState(null);
  const [editPermisosList, setEditPermisosList] = useState([]);
  const [editDatosUser, setEditDatosUser] = useState(null);
  const [editDatosForm, setEditDatosForm] = useState({ email: "", cargo: "Recepción", full_name: "" });
  const asignar = asignarCentroAUsuario;
  const crear = crearUsuarioCentro;

  const cargar = () =>
    base44.entities.User.list()
      .then((lista) => setUsuarios(lista?.items || lista || []))
      .catch(() => setUsuarios([]));

  useEffect(() => {
    if (open) {
      setMensaje("");
      setCorreo("");
      setNombre("");
      setMpps("");
      setCargo("Administrador");
      setEspecialidad("");
      setPermisos(permisosPorCargo("Administrador", centro?.modulo));
      setElegido("");
      cargar();
    }
  }, [open, centro?.modulo]);

  const delModulo = featuresDe(centro?.modulo);
  const cambiarCargoForm = (nuevoCargo) => {
    setCargo(nuevoCargo);
    setPermisos(permisosPorCargo(nuevoCargo, centro?.modulo));
    if (/nutrici/i.test(nuevoCargo)) setEspecialidad("Nutrición");
  };
  const togglePermiso = (feat) => {
    setPermisos((prev) => (prev.includes(feat) ? prev.filter((x) => x !== feat) : [...prev, feat]));
  };

  const miembros = usuarios.filter((u) => centro?.id && u.centro_id === centro.id);
  const libres = usuarios.filter((u) => !u.centro_id);

  const crearUsuario = async () => {
    const email = correo.trim().toLowerCase();
    if (!email) {
      setMensaje("Escriba el correo del usuario.");
      return;
    }
    if (clave.trim().length < 6) {
      setMensaje("La contraseña inicial debe tener al menos 6 caracteres.");
      return;
    }
    setOcupado(true);
    setMensaje("");
    try {
      const res = await crear({
        data: {
          email,
          password: clave.trim(),
          nombre: nombre.trim() || undefined,
          cargo,
          especialidad,
          permisos,
          mpps: mpps.trim() || undefined,
          centroId: centro.id,
        },
      });
      limpiarCentroCache();
      setNombre("");
      setCorreo("");
      setMpps("");
      setClave("");
      await cargar();
      setMensaje(`Usuario creado: ${res.email}`);
    } catch (err) {
      setMensaje(err?.message || "No se pudo crear el usuario.");
    } finally {
      setOcupado(false);
    }
  };

  const asignarUsuario = async (userId) => {
    if (!centro?.id || !userId) return;
    setOcupado(true);
    setMensaje("");
    try {
      await asignar({ data: { userId, centroId: centro.id } });
      limpiarCentroCache();
      setElegido("");
      await cargar();
      setMensaje("Acceso asignado. El usuario ya entra directo al CRM de este centro.");
    } catch (err) {
      setMensaje(err?.message || "No se pudo asignar el acceso.");
    } finally {
      setOcupado(false);
    }
  };

  const enviarClave = (u) => {
    setClaveTarget(u);
  };

  const quitar = async (userId) => {
    setOcupado(true);
    try {
      await asignar({ data: { userId, centroId: "" } });
      await cargar();
      setMensaje("Acceso retirado.");
    } catch (err) {
      setMensaje(err?.message || "No se pudo retirar el acceso.");
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async (u) => {
    if (!window.confirm(`¿Eliminar definitivamente al usuario "${u.full_name || u.email}"?`)) return;
    setOcupado(true);
    try {
      await eliminarUsuarioPorId(u.id);
      await cargar();
      setMensaje("Usuario eliminado.");
    } catch (err) {
      setMensaje(err?.message || "No se pudo eliminar el usuario.");
    } finally {
      setOcupado(false);
    }
  };

  const abrirEditarDatos = (u) => {
    setEditDatosUser(u);
    setEditDatosForm({
      email: u.email || "",
      cargo: u.cargo || "Recepción",
      full_name: u.full_name || "",
    });
  };

  const guardarDatosUsuario = async () => {
    if (!editDatosUser) return;
    if (!editDatosForm.email.trim()) {
      setMensaje("El correo no puede quedar vacío.");
      return;
    }
    setOcupado(true);
    try {
      await actualizarUsuarioCentro({
        data: {
          userId: editDatosUser.id,
          email: editDatosForm.email.trim().toLowerCase(),
          cargo: editDatosForm.cargo,
          nombre: editDatosForm.full_name.trim(),
          centroId: centro?.id,
        },
      });
      setEditDatosUser(null);
      await cargar();
      setMensaje("Datos del usuario actualizados.");
    } catch (err) {
      setMensaje(err?.message || "No se pudieron actualizar los datos.");
    } finally {
      setOcupado(false);
    }
  };

  const toggleActivoUsuario = async (u) => {
    setOcupado(true);
    try {
      const siguiente = u.activo === false;
      await actualizarUsuarioCentro({
        data: { userId: u.id, activo: siguiente, centroId: centro?.id },
      });
      await cargar();
      setMensaje(siguiente ? "Usuario activado." : "Usuario suspendido.");
    } catch (err) {
      setMensaje(err?.message || "No se pudo cambiar el estado.");
    } finally {
      setOcupado(false);
    }
  };

  const abrirEditarPermisos = (u) => {
    const base = Array.isArray(u.permisos) && u.permisos.length > 0
      ? u.permisos
      : permisosPorCargo(u.cargo || "Administrador", centro?.modulo);
    setEditPermisosUser(u);
    setEditPermisosList(base);
  };

  const guardarPermisosUsuario = async () => {
    if (!editPermisosUser) return;
    setOcupado(true);
    try {
      await actualizarUsuarioCentro({
        data: { userId: editPermisosUser.id, permisos: editPermisosList, centroId: centro?.id },
      });
      setEditPermisosUser(null);
      await cargar();
      setMensaje(`Permisos de ${editPermisosUser.full_name || editPermisosUser.email} actualizados.`);
    } catch (err) {
      setMensaje(err?.message || "No se pudieron actualizar los permisos.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Usuarios de {centro?.nombre || "centro"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-border p-3">
            <p className="field-label mb-2">Crear usuario para este centro</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Nombre y apellido" className="sm:col-span-2">
                <TextInput value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Dra. Ana Pérez" />
              </Field>
              <Field label="Correo electrónico">
                <TextInput
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="ana@clinica.com"
                />
              </Field>
              <Field label="Contraseña inicial">
                <PasswordInput
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                />
              </Field>
              <Field label="Cargo">
                <Select value={cargo} onChange={(e) => cambiarCargoForm(e.target.value)}>
                  {CARGOS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Especialidad asignada" hint="Adapta su panel al iniciar sesión.">
                <Select value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
                  <option value="">Todas / General del centro</option>
                  {ESPECIALIDADES_BASE.map((esp) => <option key={esp} value={esp}>{esp}</option>)}
                </Select>
              </Field>
              <Field label="Código MPPS" hint="Solo para médicos." className="sm:col-span-2">
                <TextInput value={mpps} onChange={(e) => setMpps(e.target.value)} placeholder="MPPS 108245" />
              </Field>
              <div className="sm:col-span-2">
                <p className="field-label mb-1.5">Permisos según su labor (módulo del centro)</p>
                <div className="flex flex-wrap gap-1.5">
                  {delModulo.map((feat) => {
                    const activo = permisos.includes(feat);
                    return (
                      <button
                        type="button"
                        key={feat}
                        onClick={() => togglePermiso(feat)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          activo ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary"
                        }`}
                      >
                        {activo && <Check className="h-3 w-3" />}
                        {FEATURES[feat] || feat}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <Button onClick={crearUsuario} disabled={ocupado} className="mt-2 w-full">
              <UserPlus className="h-3.5 w-3.5" /> Crear usuario y enviar acceso
            </Button>
          </div>

          <div>
            <p className="field-label mb-2">Usuarios con acceso ({miembros.length})</p>
            {miembros.length === 0 ? (
              <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[11.5px] text-muted-foreground">
                Todavía nadie del centro tiene acceso. Cree el primer usuario arriba.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {miembros.map((u) => (
                  <li key={u.id} className="rounded-lg border border-border px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-semibold">{u.full_name || u.email}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{u.email}</span>
                      </span>
                      <div className="flex shrink-0 flex-wrap items-center gap-1">
                        {u.role !== "admin" && (
                          <button
                            onClick={() => abrirEditarDatos(u)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Editar
                          </button>
                        )}
                        <button
                          onClick={() => abrirEditarPermisos(u)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Permisos
                        </button>
                        <button
                          onClick={() => enviarClave(u)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Contraseña
                        </button>
                        {u.role !== "admin" && (
                          <button
                            onClick={() => toggleActivoUsuario(u)}
                            disabled={ocupado}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold hover:bg-secondary ${
                              u.activo === false ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" /> {u.activo === false ? "Activar" : "Suspender"}
                          </button>
                        )}
                        <button
                          onClick={() => quitar(u.id)}
                          disabled={ocupado}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/10"
                        >
                          <UserMinus className="h-3.5 w-3.5" /> Retirar
                        </button>
                        {u.role !== "admin" && (
                          <button
                            onClick={() => eliminar(u)}
                            disabled={ocupado}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Eliminar
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]">
                        {u.role === "admin" ? "Propietario CRM" : u.cargo || "Sin cargo"}
                      </span>
                      {u.activo === false && (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                          Suspendido
                        </span>
                      )}
                      {u.mpps && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                          {u.mpps}
                        </span>
                      )}
                      <span className="text-[10.5px] text-muted-foreground">
                        {Array.isArray(u.permisos) && u.permisos.length > 0
                          ? `${u.permisos.length} permisos: ${u.permisos.map((p) => FEATURES[p] || p).join(", ")}`
                          : u.cargo === "Administrador" || u.role === "admin"
                            ? "Acceso completo al módulo"
                            : "Permisos por defecto del cargo"}
                      </span>
                    </p>
                    {editDatosUser?.id === u.id && (
                      <div className="mt-2.5 rounded-lg border border-primary/25 bg-primary/5 p-2.5 space-y-2">
                        <p className="field-label">Editar correo y cargo</p>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <TextInput
                            value={editDatosForm.full_name}
                            onChange={(e) => setEditDatosForm((f) => ({ ...f, full_name: e.target.value }))}
                            placeholder="Nombre"
                          />
                          <TextInput
                            type="email"
                            value={editDatosForm.email}
                            onChange={(e) => setEditDatosForm((f) => ({ ...f, email: e.target.value }))}
                            placeholder="Correo"
                          />
                          <Select
                            value={editDatosForm.cargo}
                            onChange={(e) => setEditDatosForm((f) => ({ ...f, cargo: e.target.value }))}
                          >
                            {CARGOS.map((c) => <option key={c}>{c}</option>)}
                          </Select>
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <Button type="button" variant="outline" onClick={() => setEditDatosUser(null)} className="h-7 px-2.5 text-[11px]">
                            Cancelar
                          </Button>
                          <Button type="button" onClick={guardarDatosUsuario} disabled={ocupado} className="h-7 px-2.5 text-[11px]">
                            Guardar datos
                          </Button>
                        </div>
                      </div>
                    )}
                    {editPermisosUser?.id === u.id && (
                      <div className="mt-2.5 rounded-lg border border-primary/25 bg-primary/5 p-2.5">
                        <p className="field-label mb-1.5">Editar permisos de {u.full_name || u.email}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {delModulo.map((feat) => {
                            const activo = editPermisosList.includes(feat);
                            return (
                              <button
                                type="button"
                                key={feat}
                                onClick={() =>
                                  setEditPermisosList((prev) =>
                                    prev.includes(feat) ? prev.filter((x) => x !== feat) : [...prev, feat]
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                                  activo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
                                }`}
                              >
                                {activo && <Check className="h-3 w-3" />}
                                {FEATURES[feat] || feat}
                              </button>
                            );
                          })}
                        </div>
                        <div className="mt-2 flex justify-end gap-1.5">
                          <Button type="button" variant="outline" onClick={() => setEditPermisosUser(null)} className="h-7 px-2.5 text-[11px]">
                            Cancelar
                          </Button>
                          <Button type="button" onClick={guardarPermisosUsuario} disabled={ocupado} className="h-7 px-2.5 text-[11px]">
                            Guardar permisos
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {libres.length > 0 && (
            <div>
              <p className="field-label mb-2">Asignar un usuario ya registrado</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={elegido} onChange={(e) => setElegido(e.target.value)} className="flex-1">
                  <option value="">Seleccione un usuario…</option>
                  {libres.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.email} — {u.email}
                    </option>
                  ))}
                </Select>
                <Button variant="outline" onClick={() => asignarUsuario(elegido)} disabled={ocupado || !elegido}>
                  <UserPlus className="h-3.5 w-3.5" /> Asignar
                </Button>
              </div>
            </div>
          )}

          {mensaje && <p className="text-[11.5px] font-medium text-primary">{mensaje}</p>}

          <p className="rounded-lg bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Cada usuario define su propia contraseña desde el correo de acceso y puede cambiarla cuando quiera con el
            botón “Contraseña”. Retirar el acceso deja al usuario sin datos clínicos hasta que se le asigne otro centro.
          </p>
        </div>
      </DialogContent>
      <CambiarClaveDialog
        open={Boolean(claveTarget)}
        onOpenChange={(v) => { if (!v) setClaveTarget(null); }}
        targetUser={claveTarget}
        isSelf={false}
        onSaved={cargar}
      />
    </Dialog>
  );
}