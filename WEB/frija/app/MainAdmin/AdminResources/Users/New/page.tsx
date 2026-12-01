"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada, SucursalAPI } from "@/lib/api";

const LISTA = "/MainAdmin/AdminResources/Users";

// `valor` es el enum users.role de la base: es lo que espera la API.
const ROLES_DISPONIBLES: { valor: string; etiqueta: string }[] = [
  { valor: "ADMIN", etiqueta: "Administrador" },
  { valor: "MANAGER", etiqueta: "Gerente" },
  { valor: "SALES", etiqueta: "Vendedor" },
  { valor: "INVENTORY", etiqueta: "Inventario" },
  { valor: "CUSTOMER", etiqueta: "Cliente" },
];

// Roles que trabajan en una sucursal; el vendedor la necesita para vender.
const ROLES_CON_SUCURSAL = ["MANAGER", "SALES", "INVENTORY"];

const MIN_PASSWORD = 8;
// Si la API no responde en este tiempo se muestra un error, no "Guardando..." para siempre.
const LIMITE_MS = 15000;

interface NuevoUsuarioPayload {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  correo: string;
  telefono: string;
  contrasena: string;
  rol: string;
  sucursal: string;
}

const VACIO: NuevoUsuarioPayload = {
  nombre: "",
  apellidoPaterno: "",
  apellidoMaterno: "",
  correo: "",
  telefono: "",
  contrasena: "",
  rol: "",
  sucursal: "",
};

// Mensajes de la API traducidos para el administrador.
const MENSAJES_API: Record<string, string> = {
  "Email already exists": "Ese correo ya está registrado.",
  "email must be a valid email address": "El correo no tiene un formato válido.",
  "password must be at least 8 characters": "La contraseña debe tener al menos 8 caracteres.",
  "phone must be 15 chars max": "El teléfono admite máximo 15 caracteres.",
  "Only ADMIN can assign privileged roles": "Solo un administrador puede asignar ese rol.",
};

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

export default function AgregarUsuarioPage() {
  const router = useRouter();

  const [form, setForm] = useState<NuevoUsuarioPayload>(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: "error" | "exito";
    texto: string;
  } | null>(null);

  const [sucursales, setSucursales] = useState<SucursalAPI[]>([]);

  // Sucursales activas para el selector
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    apiGet<SucursalAPI[]>("/branches", token, controller.signal)
      .then((lista) => setSucursales(lista.filter((s) => s.status === "ACTIVE")))
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
        }
      });

    return () => controller.abort();
  }, [router]);

  const cambiar = (campo: keyof NuevoUsuarioPayload, valor: string) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
    if (feedback) setFeedback(null);
  };

  const conSucursal = ROLES_CON_SUCURSAL.includes(form.rol);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.contrasena.length < MIN_PASSWORD) {
      setFeedback({
        tipo: "error",
        texto: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`,
      });
      return;
    }
    if (form.rol === "SALES" && !form.sucursal) {
      setFeedback({ tipo: "error", texto: "Elige la sucursal donde venderá." });
      return;
    }

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    // Nombres de campo y valores tal como los espera POST /users
    const datos = {
      first_name: form.nombre.trim(),
      paternal_last_name: form.apellidoPaterno.trim(),
      maternal_last_name: form.apellidoMaterno.trim() || null,
      email: form.correo.trim().toLowerCase(),
      phone: form.telefono.trim() || null,
      password: form.contrasena,
      role: form.rol,
      branch_id: conSucursal && form.sucursal ? Number(form.sucursal) : null,
    };

    setEnviando(true);
    setFeedback(null);

    try {
      const respuesta = await fetch(`${API_URL}/users`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(datos),
        signal: AbortSignal.timeout(LIMITE_MS),
      });

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        const mensaje: string | undefined = resultado.error;
        throw new Error(
          (mensaje && MENSAJES_API[mensaje]) || mensaje || "No se pudo guardar el usuario."
        );
      }

      // Guardado: de vuelta a la lista, que ya lo muestra
      router.push(LISTA);
    } catch (err) {
      setFeedback({
        tipo: "error",
        texto:
          err instanceof DOMException && err.name === "TimeoutError"
            ? "La API no respondió. Revisa que el servidor PHP esté corriendo."
            : err instanceof TypeError
              ? "No se pudo conectar con la API. Revisa que el servidor PHP esté corriendo."
              : err instanceof Error
                ? err.message
                : "No se pudo guardar el usuario.",
      });
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      {/* Ventana flotante */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        {/* Encabezado */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              +
            </div>

            <div>
              <h1 className="text-xl font-semibold">Agregar Usuario</h1>
              <p className="text-xs text-gray-300 mt-1">
                Registra un nuevo usuario en el sistema
              </p>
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
          <form onSubmit={guardar} className="p-8 space-y-7">
            {/* DATOS PERSONALES */}
            <section>
              <h2 className={estiloSeccion}>Datos personales</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label htmlFor="nombre" className={estiloLabel}>
                    Nombre <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="nombre"
                    type="text"
                    required
                    value={form.nombre}
                    onChange={(e) => cambiar("nombre", e.target.value)}
                    placeholder="Ingresa el nombre"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="apellidoPaterno" className={estiloLabel}>
                    Apellido paterno <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="apellidoPaterno"
                    type="text"
                    required
                    value={form.apellidoPaterno}
                    onChange={(e) => cambiar("apellidoPaterno", e.target.value)}
                    placeholder="Ingresa el apellido paterno"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="apellidoMaterno" className={estiloLabel}>
                    Apellido materno
                  </label>
                  <input
                    id="apellidoMaterno"
                    type="text"
                    value={form.apellidoMaterno}
                    onChange={(e) => cambiar("apellidoMaterno", e.target.value)}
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
                  <label htmlFor="correo" className={estiloLabel}>
                    Correo electrónico <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="correo"
                    type="email"
                    required
                    value={form.correo}
                    onChange={(e) => cambiar("correo", e.target.value)}
                    placeholder="Ingresa el correo electrónico"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="telefono" className={estiloLabel}>
                    Teléfono
                  </label>
                  <input
                    id="telefono"
                    type="tel"
                    value={form.telefono}
                    onChange={(e) => cambiar("telefono", e.target.value)}
                    placeholder="Ingresa el teléfono"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="contrasena" className={estiloLabel}>
                    Contraseña <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="contrasena"
                    type="password"
                    required
                    minLength={MIN_PASSWORD}
                    autoComplete="new-password"
                    value={form.contrasena}
                    onChange={(e) => cambiar("contrasena", e.target.value)}
                    placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="rol" className={estiloLabel}>
                    Rol <span className="text-[#D9A441]">*</span>
                  </label>
                  <select
                    id="rol"
                    required
                    value={form.rol}
                    onChange={(e) => cambiar("rol", e.target.value)}
                    className={`${estiloInput} cursor-pointer`}
                  >
                    <option value="" disabled className="bg-[#29312D] text-white">
                      Seleccionar
                    </option>
                    {ROLES_DISPONIBLES.map((rol) => (
                      <option
                        key={rol.valor}
                        value={rol.valor}
                        className="bg-[#29312D] text-white"
                      >
                        {rol.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>

                {/* SUCURSAL: solo para roles que trabajan en una */}
                {conSucursal && (
                  <div>
                    <label htmlFor="sucursal" className={estiloLabel}>
                      Sucursal{" "}
                      {form.rol === "SALES" && <span className="text-[#D9A441]">*</span>}
                    </label>
                    <select
                      id="sucursal"
                      required={form.rol === "SALES"}
                      value={form.sucursal}
                      onChange={(e) => cambiar("sucursal", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      <option value="" className="bg-[#29312D] text-white">
                        {form.rol === "SALES" ? "Seleccionar" : "Sin sucursal"}
                      </option>
                      {sucursales.map((s) => (
                        <option
                          key={s.branch_id}
                          value={s.branch_id}
                          className="bg-[#29312D] text-white"
                        >
                          {s.name} ({s.city})
                        </option>
                      ))}
                    </select>
                    {form.rol === "SALES" && (
                      <p className="mt-1.5 text-xs text-gray-400">
                        El vendedor solo podrá vender en esta sucursal.
                      </p>
                    )}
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
                {enviando ? "Guardando..." : "+ Agregar Usuario"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
