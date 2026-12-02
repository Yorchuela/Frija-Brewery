
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearUsuarioEnBD, ROLES_CON_SUCURSAL } from "./actions";
import { getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SucursalAPI } from "@/lib/api";
import type { NuevoUsuarioPayload } from "./actions";

const LISTA = "/MainAdmin/AdminResources/Users";

const ROLES_DISPONIBLES = [
  "Administrador",
  "Gerente",
  "Vendedor",
  "Inventario",
  "Clientes",
];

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

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all disabled:opacity-60";

const estiloLabel =
  "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

export default function AgregarUsuarioPage() {
  const router = useRouter();

  const [form, setForm] =
    useState<NuevoUsuarioPayload>(VACIO);

  const [enviando, setEnviando] = useState(false);

  const [sucursales, setSucursales] = useState<SucursalAPI[]>([]);

  // Sucursales activas para el selector
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const controller = new AbortController();
    apiGet<SucursalAPI[]>("/branches", token, controller.signal)
      .then((lista) => setSucursales(lista.filter((s) => s.status === "ACTIVE")))
      .catch((err) => {
        if (!esCancelacion(err)) setSucursales([]);
      });

    return () => controller.abort();
  }, []);

  const [feedback, setFeedback] = useState<{
    tipo: "error" | "exito";
    texto: string;
  } | null>(null);

  const cambiar = (
    campo: keyof NuevoUsuarioPayload,
    valor: string
  ) => {
    setForm((prev) => ({
      ...prev,
      [campo]: valor,
    }));

    if (feedback) setFeedback(null);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (enviando) return;

    setFeedback(null);

    if (
      !form.nombre.trim() ||
      !form.apellidoPaterno.trim() ||
      !form.correo.trim() ||
      !form.contrasena ||
      !form.rol
    ) {
      setFeedback({
        tipo: "error",
        texto: "Completa todos los campos obligatorios.",
      });
      return;
    }

    if (ROLES_CON_SUCURSAL.includes(form.rol) && !form.sucursal) {
      setFeedback({
        tipo: "error",
        texto: "Elige la sucursal: el panel de este rol la necesita para mostrar sus datos.",
      });
      return;
    }

    if (form.contrasena.length < 8) {
      setFeedback({
        tipo: "error",
        texto: "La contraseña debe tener al menos 8 caracteres.",
      });
      return;
    }

    setEnviando(true);

    try {
      const respuesta = await crearUsuarioEnBD(form);

      if (!respuesta.ok) {
        setFeedback({
          tipo: "error",
          texto: respuesta.mensaje,
        });
        return;
      }

      // Next.js conserva esta pantalla oculta al volver a la lista: se deja
      // limpia para que al abrirla otra vez no muestre el aviso anterior.
      setFeedback(null);
      setForm(VACIO);

      router.push(LISTA);
      router.refresh();

    } catch {
      setFeedback({
        tipo: "error",
        texto:
          "No se pudo confirmar el registro. Consulta la lista de usuarios antes de reintentar.",
      });
    } finally {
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
              <h1 className="text-xl font-semibold">
                Agregar Usuario
              </h1>

              <p className="text-xs text-gray-300 mt-1">
                Registra un nuevo usuario en el sistema
              </p>
            </div>

          </div>

          <button
            type="button"
            aria-label="Cerrar"
            disabled={enviando}
            onClick={() => router.push(LISTA)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:bg-white/10 hover:text-white transition-colors text-2xl cursor-pointer disabled:opacity-50"
          >
            ×
          </button>

        </div>

        {/* Contenido desplazable */}
        <div className="overflow-y-auto flex-1">

          <form
            onSubmit={guardar}
            className="p-8 space-y-7"
          >

            {/* DATOS PERSONALES */}
            <section>

              <h2 className={estiloSeccion}>
                Datos personales
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                {/* Nombre */}
                <div className="md:col-span-2">

                  <label
                    htmlFor="nombre"
                    className={estiloLabel}
                  >
                    Nombre{" "}
                    <span className="text-[#D9A441]">*</span>
                  </label>

                  <input
                    id="nombre"
                    type="text"
                    required
                    maxLength={50}
                    disabled={enviando}
                    autoComplete="given-name"
                    value={form.nombre}
                    onChange={(e) =>
                      cambiar("nombre", e.target.value)
                    }
                    placeholder="Ingresa el nombre"
                    className={estiloInput}
                  />

                </div>

                {/* Apellido paterno */}
                <div>

                  <label
                    htmlFor="apellidoPaterno"
                    className={estiloLabel}
                  >
                    Apellido paterno{" "}
                    <span className="text-[#D9A441]">*</span>
                  </label>

                  <input
                    id="apellidoPaterno"
                    type="text"
                    required
                    maxLength={50}
                    disabled={enviando}
                    value={form.apellidoPaterno}
                    onChange={(e) =>
                      cambiar("apellidoPaterno", e.target.value)
                    }
                    placeholder="Ingresa el apellido paterno"
                    className={estiloInput}
                  />

                </div>

                {/* Apellido materno */}
                <div>

                  <label
                    htmlFor="apellidoMaterno"
                    className={estiloLabel}
                  >
                    Apellido materno
                  </label>

                  <input
                    id="apellidoMaterno"
                    type="text"
                    maxLength={50}
                    disabled={enviando}
                    value={form.apellidoMaterno}
                    onChange={(e) =>
                      cambiar("apellidoMaterno", e.target.value)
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

              <h2 className={estiloSeccion}>
                Contacto y acceso
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                {/* Correo electrónico */}
                <div>

                  <label
                    htmlFor="correo"
                    className={estiloLabel}
                  >
                    Correo electrónico{" "}
                    <span className="text-[#D9A441]">*</span>
                  </label>

                  <input
                    id="correo"
                    type="email"
                    required
                    maxLength={100}
                    disabled={enviando}
                    autoComplete="email"
                    value={form.correo}
                    onChange={(e) =>
                      cambiar("correo", e.target.value)
                    }
                    placeholder="Ingresa el correo electrónico"
                    className={estiloInput}
                  />

                </div>

                {/* Teléfono */}
                <div>

                  <label
                    htmlFor="telefono"
                    className={estiloLabel}
                  >
                    Teléfono
                  </label>

                  <input
                    id="telefono"
                    type="tel"
                    maxLength={15}
                    disabled={enviando}
                    autoComplete="tel"
                    value={form.telefono}
                    onChange={(e) =>
                      cambiar("telefono", e.target.value)
                    }
                    placeholder="Ingresa el teléfono"
                    className={estiloInput}
                  />

                </div>

                {/* Contraseña */}
                <div>

                  <label
                    htmlFor="contrasena"
                    className={estiloLabel}
                  >
                    Contraseña{" "}
                    <span className="text-[#D9A441]">*</span>
                  </label>

                  <input
                    id="contrasena"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    disabled={enviando}
                    autoComplete="new-password"
                    value={form.contrasena}
                    onChange={(e) =>
                      cambiar("contrasena", e.target.value)
                    }
                    placeholder="Ingresa la contraseña"
                    className={estiloInput}
                  />

                  <p className="text-xs text-gray-400 mt-2">
                    Mínimo 8 caracteres.
                  </p>

                </div>

                {/* Rol */}
                <div>

                  <label
                    htmlFor="rol"
                    className={estiloLabel}
                  >
                    Rol{" "}
                    <span className="text-[#D9A441]">*</span>
                  </label>

                  <select
                    id="rol"
                    required
                    disabled={enviando}
                    value={form.rol}
                    onChange={(e) =>
                      cambiar("rol", e.target.value)
                    }
                    className={`${estiloInput} cursor-pointer`}
                  >

                    <option
                      value=""
                      disabled
                      className="bg-[#29312D] text-white"
                    >
                      Seleccionar
                    </option>

                    {ROLES_DISPONIBLES.map((rol) => (
                      <option
                        key={rol}
                        value={rol}
                        className="bg-[#29312D] text-white"
                      >
                        {rol}
                      </option>
                    ))}

                  </select>

                </div>

                {/* Sucursal: solo para roles que trabajan en una */}
                {ROLES_CON_SUCURSAL.includes(form.rol) && (
                  <div>
                    <label htmlFor="sucursal" className={estiloLabel}>
                      Sucursal{" "}
                      <span className="text-[#D9A441]">*</span>
                    </label>

                    <select
                      id="sucursal"
                      required
                      disabled={enviando}
                      value={form.sucursal}
                      onChange={(e) => cambiar("sucursal", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      <option value="" disabled className="bg-[#29312D] text-white">
                        Seleccionar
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
                disabled={enviando}
                onClick={() => router.push(LISTA)}
                className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={enviando}
                className="w-full sm:w-auto px-7 py-3 text-sm font-semibold text-[#171A18] bg-[#D9A441] hover:bg-[#E3B14F] disabled:opacity-60 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
              >

                {enviando ? (
                  <span className="flex items-center justify-center gap-2">

                    <span className="w-4 h-4 border-2 border-[#171A18]/30 border-t-[#171A18] rounded-full animate-spin" />

                    Guardando...

                  </span>
                ) : (
                  "+ Agregar Usuario"
                )}

              </button>

            </div>

          </form>

        </div>

      </div>

    </div>
  );
}
