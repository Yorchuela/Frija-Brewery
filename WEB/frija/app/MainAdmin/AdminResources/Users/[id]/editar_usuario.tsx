"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SucursalAPI } from "@/lib/api";

// Roles que trabajan en una sucursal: su panel la necesita para mostrar datos.
const ROLES_CON_SUCURSAL = ["MANAGER", "INVENTORY", "SALES"];

const LISTA = "/MainAdmin/AdminResources/Users";

// Valores del enum `role` en la base, con su nombre en pantalla.
const ROLES: { valor: string; etiqueta: string }[] = [
  { valor: "ADMIN", etiqueta: "Administrador" },
  { valor: "MANAGER", etiqueta: "Gerente" },
  { valor: "SALES", etiqueta: "Vendedor" },
  { valor: "INVENTORY", etiqueta: "Inventario" },
  { valor: "CUSTOMER", etiqueta: "Cliente" },
];

const ESTADOS: { valor: string; etiqueta: string }[] = [
  { valor: "ACTIVE", etiqueta: "Activo" },
  { valor: "SUSPENDED", etiqueta: "Suspendido" },
  { valor: "BLOCKED", etiqueta: "Bloqueado" },
];

interface UsuarioAPI {
  user_id: number;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string | null;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  branch_id: number | null;
}

interface Formulario {
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string;
  email: string;
  phone: string;
  password: string;
  role: string;
  status: string;
  sucursal: string; // branch_id como texto; "" = sin sucursal
}

// Mensajes de la API traducidos para el usuario.
const MENSAJES_API: Record<string, string> = {
  "Email already exists": "Ese correo ya está registrado en otra cuenta.",
  "email must be a valid email address": "El correo no tiene un formato válido.",
  "password must be at least 8 characters":
    "La contraseña debe tener al menos 8 caracteres.",
  "The last active ADMIN cannot lose its role":
    "Es el último administrador activo: no puede cambiar de rol.",
  "The last active ADMIN cannot be suspended or blocked":
    "Es el último administrador activo: no puede suspenderse ni bloquearse.",
  "Only ADMIN can modify an administrator account":
    "Solo un administrador puede modificar a otro administrador.",
  "You can only modify your own account":
    "Solo puedes modificar tu propia cuenta.",
  "phone must be 15 chars max": "El teléfono admite máximo 15 caracteres.",
  "Branch does not exist or is not active": "La sucursal elegida no existe o no está activa.",
};

function traducirError(error?: string): string {
  if (!error) return "No se pudieron guardar los cambios.";
  return MENSAJES_API[error] ?? error;
}

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

export default function EditarUsuario() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [form, setForm] = useState<Formulario | null>(null);
  const [sucursales, setSucursales] = useState<SucursalAPI[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: "error" | "exito";
    texto: string;
  } | null>(null);

  // Cargar los datos actuales del usuario.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/users/${id}`, {
      headers: authHeaders(token),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (respuesta) => {
        if (respuesta.status === 401) {
          clearSession();
          router.replace("/");
          return;
        }

        const resultado = await respuesta.json();

        if (respuesta.status === 404) {
          throw new Error("El usuario no existe.");
        }
        if (respuesta.status === 403) {
          throw new Error("No tienes permiso para ver este usuario.");
        }
        if (!respuesta.ok || !resultado.data) {
          throw new Error(resultado.error || "No se pudo cargar el usuario.");
        }

        const u = resultado.data as UsuarioAPI;
        setForm({
          first_name: u.first_name,
          paternal_last_name: u.paternal_last_name,
          maternal_last_name: u.maternal_last_name ?? "",
          email: u.email,
          phone: u.phone ?? "",
          password: "",
          role: u.role,
          status: u.status,
          sucursal: u.branch_id ? String(u.branch_id) : "",
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorCarga(
          err instanceof Error ? err.message : "No se pudo cargar el usuario."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [id, router]);

  // Sucursales para el selector (si falla, el selector queda vacío)
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const controller = new AbortController();
    apiGet<SucursalAPI[]>("/branches", token, controller.signal)
      .then(setSucursales)
      .catch((err) => {
        if (!esCancelacion(err)) setSucursales([]);
      });

    return () => controller.abort();
  }, []);

  const cambiar = (campo: keyof Formulario, valor: string) => {
    setForm((prev) => (prev ? { ...prev, [campo]: valor } : prev));
    if (feedback) setFeedback(null);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    if (form.password && form.password.length < 8) {
      setFeedback({
        tipo: "error",
        texto: "La contraseña debe tener al menos 8 caracteres.",
      });
      return;
    }

    const conSucursal = ROLES_CON_SUCURSAL.includes(form.role);
    if (conSucursal && !form.sucursal) {
      setFeedback({
        tipo: "error",
        texto: "Elige la sucursal: el panel de este rol la necesita para mostrar sus datos.",
      });
      return;
    }

    // Los campos opcionales vacíos se guardan como NULL.
    // La contraseña solo se envía si se escribió una nueva.
    const datos: Record<string, string | number | null> = {
      first_name: form.first_name.trim(),
      paternal_last_name: form.paternal_last_name.trim(),
      maternal_last_name: form.maternal_last_name.trim() || null,
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      role: form.role,
      status: form.status,
      // Admin y Cliente no trabajan en una sucursal
      branch_id: conSucursal ? Number(form.sucursal) : null,
    };
    if (form.password) {
      datos.password = form.password;
    }

    setEnviando(true);
    setFeedback(null);

    try {
      const respuesta = await fetch(`${API_URL}/users/${id}`, {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify(datos),
      });

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        throw new Error(traducirError(resultado.error));
      }

      // Next.js conserva esta pantalla oculta al volver a la lista: si el
      // botón se queda en "Guardando...", aparece congelado al reabrirla.
      setEnviando(false);
      router.push(LISTA);
    } catch (err) {
      setFeedback({
        tipo: "error",
        texto:
          err instanceof Error
            ? err.message
            : "No se pudieron guardar los cambios.",
      });
      setEnviando(false);
    }
  };

  const subtitulo = form
    ? `${form.first_name} ${form.paternal_last_name}`.trim() ||
      "Actualiza los datos del usuario"
    : "Actualiza los datos del usuario";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      {/* Ventana flotante */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        {/* Encabezado */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              ✎
            </div>

            <div>
              <h1 className="text-xl font-semibold">Modificar Usuario</h1>
              <p className="text-xs text-gray-300 mt-1">{subtitulo}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => router.push(LISTA)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:bg-white/10 hover:text-white transition-colors text-2xl cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="overflow-y-auto flex-1">
          {cargando ? (
            <p className="p-8 text-sm text-gray-400">Cargando usuario...</p>
          ) : errorCarga || !form ? (
            <div className="p-8 flex flex-col items-start gap-4">
              <p role="alert" className="text-sm text-red-400">
                {errorCarga || "No se pudo cargar el usuario."}
              </p>
              <Link
                href={LISTA}
                className="text-sm text-gray-300 hover:text-[#D9A441] transition-colors"
              >
                &larr; Volver a Usuarios
              </Link>
            </div>
          ) : (
            <form onSubmit={guardar} className="p-8 space-y-7">
              {/* DATOS PERSONALES */}
              <section>
                <h2 className={estiloSeccion}>Datos personales</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label htmlFor="first_name" className={estiloLabel}>
                      Nombre <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="first_name"
                      type="text"
                      required
                      maxLength={50}
                      value={form.first_name}
                      onChange={(e) => cambiar("first_name", e.target.value)}
                      placeholder="Ingresa el nombre"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="paternal_last_name" className={estiloLabel}>
                      Apellido paterno <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="paternal_last_name"
                      type="text"
                      required
                      maxLength={50}
                      value={form.paternal_last_name}
                      onChange={(e) =>
                        cambiar("paternal_last_name", e.target.value)
                      }
                      placeholder="Ingresa el apellido paterno"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="maternal_last_name" className={estiloLabel}>
                      Apellido materno
                    </label>
                    <input
                      id="maternal_last_name"
                      type="text"
                      maxLength={50}
                      value={form.maternal_last_name}
                      onChange={(e) =>
                        cambiar("maternal_last_name", e.target.value)
                      }
                      placeholder="Ingresa el apellido materno"
                      className={estiloInput}
                    />
                  </div>
                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* CONTACTO Y ACCESO */}
              <section>
                <h2 className={estiloSeccion}>Contacto y acceso</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="email" className={estiloLabel}>
                      Correo electrónico <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      maxLength={100}
                      value={form.email}
                      onChange={(e) => cambiar("email", e.target.value)}
                      placeholder="Ingresa el correo electrónico"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="phone" className={estiloLabel}>
                      Teléfono
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      maxLength={15}
                      value={form.phone}
                      onChange={(e) => cambiar("phone", e.target.value)}
                      placeholder="Ingresa el teléfono"
                      className={estiloInput}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="password" className={estiloLabel}>
                      Nueva contraseña
                    </label>
                    <input
                      id="password"
                      type="password"
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => cambiar("password", e.target.value)}
                      placeholder="Déjala vacía para no cambiarla"
                      className={estiloInput}
                    />
                    <p className="mt-2 text-xs text-gray-400">
                      Mínimo 8 caracteres.
                    </p>
                  </div>
                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* ROL Y ESTADO */}
              <section>
                <h2 className={estiloSeccion}>Rol y estado</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="role" className={estiloLabel}>
                      Rol <span className="text-[#D9A441]">*</span>
                    </label>
                    <select
                      id="role"
                      value={form.role}
                      onChange={(e) => cambiar("role", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      {ROLES.map((r) => (
                        <option
                          key={r.valor}
                          value={r.valor}
                          className="bg-[#29312D] text-white"
                        >
                          {r.etiqueta}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="status" className={estiloLabel}>
                      Estado <span className="text-[#D9A441]">*</span>
                    </label>
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) => cambiar("status", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      {ESTADOS.map((s) => (
                        <option
                          key={s.valor}
                          value={s.valor}
                          className="bg-[#29312D] text-white"
                        >
                          {s.etiqueta}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* SUCURSAL: solo para roles que trabajan en una */}
                  {ROLES_CON_SUCURSAL.includes(form.role) && (
                    <div>
                      <label htmlFor="sucursal" className={estiloLabel}>
                        Sucursal <span className="text-[#D9A441]">*</span>
                      </label>
                      <select
                        id="sucursal"
                        required
                        value={form.sucursal}
                        onChange={(e) => cambiar("sucursal", e.target.value)}
                        className={`${estiloInput} cursor-pointer`}
                      >
                        <option value="" disabled className="bg-[#29312D] text-white">
                          Seleccionar
                        </option>
                        {sucursales
                          .filter((s) => s.status === "ACTIVE" || String(s.branch_id) === form.sucursal)
                          .map((s) => (
                            <option
                              key={s.branch_id}
                              value={s.branch_id}
                              className="bg-[#29312D] text-white"
                            >
                              {s.name} ({s.city}){s.status === "ACTIVE" ? "" : " — inactiva"}
                            </option>
                          ))}
                      </select>
                      <p className="mt-1.5 text-xs text-gray-400">
                        Solo verá y moverá datos de esta sucursal.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* MENSAJE DE ESTADO */}
              {feedback && (
                <p
                  role="alert"
                  className={`text-sm rounded-xl p-3 border ${
                    feedback.tipo === "error"
                      ? "text-red-300 bg-red-500/10 border-red-500/20"
                      : "text-emerald-300 bg-emerald-500/10 border-emerald-500/20"
                  }`}
                >
                  {feedback.texto}
                </p>
              )}

              {/* BOTONES */}
              <div className="flex flex-col-reverse sm:flex-row justify-end items-center gap-3 pt-5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => router.push(LISTA)}
                  className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={enviando}
                  className="w-full sm:w-auto px-7 py-3 text-sm font-semibold text-[#171A18] bg-[#D9A441] hover:bg-[#E3B14F] disabled:opacity-60 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  {enviando ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
