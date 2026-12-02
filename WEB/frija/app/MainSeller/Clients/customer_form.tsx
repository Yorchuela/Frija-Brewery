
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import { MENSAJE_TELEFONO, soloDigitos, telefonoValido } from "@/lib/telefono";
import { apiGet, ClienteAPI, esCancelacion, SesionExpirada } from "@/lib/api";

const LISTA = "/MainSeller/Clients";

interface Formulario {
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string;
  email: string;
  phone: string;
  status: string;
  password: string;
}

const MIN_PASSWORD = 8;
const LIMITE_MS = 15000;

const VACIO: Formulario = {
  first_name: "",
  paternal_last_name: "",
  maternal_last_name: "",
  email: "",
  phone: "",
  status: "ACTIVE",
  password: "",
};

const MENSAJES_API: Record<string, string> = {
  "Email already exists": "Ese correo ya está registrado.",
  "email must be a valid email address":
    "El correo no tiene un formato válido.",
  "first_name is required": "El nombre es obligatorio.",
  "paternal_last_name is required":
    "El apellido paterno es obligatorio.",
  "email is required": "El correo es obligatorio.",
  "phone must be exactly 10 digits": MENSAJE_TELEFONO,
  "password must be at least 8 characters":
    "La contraseña debe tener al menos 8 caracteres.",
  "Only ADMIN can block a customer":
    "Solo el administrador puede bloquear clientes.",
  "Only ADMIN can change the status of a blocked customer":
    "Este cliente está bloqueado: solo el administrador puede cambiar su estado.",
  "Only SALES and ADMIN users can manage customers":
    "Tu usuario no puede registrar ni modificar clientes.",
};

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel =
  "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

interface Props {
  id?: string;
}

export default function FormularioCliente({ id }: Props) {
  const router = useRouter();
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(
    editando ? null : VACIO
  );

  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [verPassword, setVerPassword] = useState(false);

  // Cargar información del cliente al editar.
  useEffect(() => {
    if (!editando) return;

    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    apiGet<ClienteAPI>(
      `/customers/${id}`,
      token,
      controller.signal
    )
      .then((c) => {
        setForm({
          first_name: c.first_name,
          paternal_last_name: c.paternal_last_name,
          maternal_last_name: c.maternal_last_name ?? "",
          email: c.email,
          phone: c.phone ?? "",
          status: c.status,
          password: "",
        });
      })
      .catch((err) => {
        if (esCancelacion(err)) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        setErrorCarga(
          err instanceof Error &&
            err.message === "Customer not found"
            ? "El cliente no existe."
            : err instanceof Error
              ? err.message
              : "No se pudo cargar el cliente."
        );
      });

    return () => controller.abort();
  }, [editando, id, router]);

  const cambiar = (
    campo: keyof Formulario,
    valor: string
  ) => {
    setForm((prev) =>
      prev ? { ...prev, [campo]: valor } : prev
    );

    if (error) setError("");
  };

  // Guardar cliente.
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form) return;

    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    if (!telefonoValido(form.phone)) {
      setError(MENSAJE_TELEFONO);
      return;
    }

    if (
      form.password &&
      form.password.length < MIN_PASSWORD
    ) {
      setError(
        `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`
      );
      return;
    }

    const datos: Record<string, string> = {
      first_name: form.first_name,
      paternal_last_name: form.paternal_last_name,
      maternal_last_name: form.maternal_last_name,
      email: form.email,
      phone: form.phone,
    };

    if (editando && form.status !== "BLOCKED") {
      datos.status = form.status;
    }

    if (form.password) {
      datos.password = form.password;
    }

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando
          ? `${API_URL}/customers/${id}`
          : `${API_URL}/customers`,
        {
          method: editando ? "PATCH" : "POST",
          headers: authHeaders(token),
          body: JSON.stringify(datos),
          signal: AbortSignal.timeout(LIMITE_MS),
        }
      );

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        const mensaje: string | undefined = resultado.error;

        throw new Error(
          (mensaje && MENSAJES_API[mensaje]) ||
            mensaje ||
            "No se pudieron guardar los datos."
        );
      }

      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof DOMException &&
          err.name === "TimeoutError"
          ? "La API no respondió. Revisa que el servidor PHP esté corriendo e inténtalo de nuevo."
          : err instanceof TypeError
            ? "No se pudo conectar con la API. Revisa que el servidor PHP esté corriendo."
            : err instanceof Error
              ? err.message
              : "No se pudieron guardar los datos."
      );

      setEnviando(false);
    }
  };

  const titulo = editando
    ? "Modificar Cliente"
    : "Agregar Cliente";

  const subtitulo = editando
    ? form
      ? `${form.first_name} ${form.paternal_last_name}`.trim() ||
        "Actualiza los datos del cliente"
      : "Actualiza los datos del cliente"
    : "Registra un nuevo cliente en el sistema";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

      {/* VENTANA PRINCIPAL */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">

        {/* ENCABEZADO */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">

          <div className="flex items-center gap-3">

            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              {editando ? "✎" : "+"}
            </div>

            <div>
              <h1 className="text-xl font-semibold">
                {titulo}
              </h1>

              <p className="text-xs text-gray-300 mt-1">
                {subtitulo}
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

        {/* CONTENIDO */}
        <div className="overflow-y-auto flex-1">

          {errorCarga ? (

            <div className="p-8 flex flex-col items-start gap-4">

              <p
                role="alert"
                className="text-sm text-red-400"
              >
                {errorCarga}
              </p>

              <Link
                href={LISTA}
                className="text-sm text-gray-300 hover:text-[#D9A441] transition-colors"
              >
                &larr; Volver a Clientes
              </Link>

            </div>

          ) : !form ? (

            <p className="p-8 text-sm text-gray-400">
              Cargando cliente...
            </p>

          ) : (

            <form
              onSubmit={guardar}
              className="p-8 space-y-7"
            >

              {/* INFORMACIÓN PERSONAL */}
              <section>

                <h2 className={estiloSeccion}>
                  Información personal
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

                  <div>
                    <label
                      htmlFor="first_name"
                      className={estiloLabel}
                    >
                      Nombre{" "}
                      <span className="text-[#D9A441]">*</span>
                    </label>

                    <input
                      id="first_name"
                      type="text"
                      required
                      maxLength={50}
                      value={form.first_name}
                      onChange={(e) =>
                        cambiar("first_name", e.target.value)
                      }
                      placeholder="Ingresa el nombre"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="paternal_last_name"
                      className={estiloLabel}
                    >
                      Apellido paterno{" "}
                      <span className="text-[#D9A441]">*</span>
                    </label>

                    <input
                      id="paternal_last_name"
                      type="text"
                      required
                      maxLength={50}
                      value={form.paternal_last_name}
                      onChange={(e) =>
                        cambiar(
                          "paternal_last_name",
                          e.target.value
                        )
                      }
                      placeholder="Ingresa el apellido paterno"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="maternal_last_name"
                      className={estiloLabel}
                    >
                      Apellido materno
                    </label>

                    <input
                      id="maternal_last_name"
                      type="text"
                      maxLength={50}
                      value={form.maternal_last_name}
                      onChange={(e) =>
                        cambiar(
                          "maternal_last_name",
                          e.target.value
                        )
                      }
                      placeholder="Ingresa el apellido materno"
                      className={estiloInput}
                    />
                  </div>

                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* CONTACTO */}
              <section>

                <h2 className={estiloSeccion}>
                  Contacto
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                  <div>
                    <label
                      htmlFor="email"
                      className={estiloLabel}
                    >
                      Correo electrónico{" "}
                      <span className="text-[#D9A441]">*</span>
                    </label>

                    <input
                      id="email"
                      type="email"
                      required
                      maxLength={100}
                      value={form.email}
                      onChange={(e) =>
                        cambiar("email", e.target.value)
                      }
                      placeholder="Ingresa el correo electrónico"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className={estiloLabel}
                    >
                      Teléfono
                    </label>

                    <input
                      id="phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      title={MENSAJE_TELEFONO}
                      value={form.phone}
                      onChange={(e) =>
                        cambiar("phone", soloDigitos(e.target.value))
                      }
                      placeholder="10 dígitos"
                      className={estiloInput}
                    />
                  </div>

                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* ACCESO Y ESTADO */}
              <section>

                <h2 className={estiloSeccion}>
                  {editando
                    ? "Acceso y estado"
                    : "Acceso del cliente"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                  {/* CONTRASEÑA */}
                  <div>

                    <label
                      htmlFor="password"
                      className={estiloLabel}
                    >
                      {editando
                        ? "Nueva contraseña"
                        : "Contraseña"}
                    </label>

                    <div className="relative">

                      <input
                        id="password"
                        type={verPassword ? "text" : "password"}
                        autoComplete="new-password"
                        maxLength={255}
                        value={form.password}
                        onChange={(e) =>
                          cambiar("password", e.target.value)
                        }
                        placeholder={
                          editando
                            ? "Déjala vacía para no cambiarla"
                            : "Opcional"
                        }
                        className={`${estiloInput} pr-24`}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setVerPassword((v) => !v)
                        }
                        className="absolute inset-y-0 right-3 my-auto h-7 px-2 text-xs text-gray-300 hover:text-[#D9A441] transition-colors cursor-pointer"
                      >
                        {verPassword ? "Ocultar" : "Mostrar"}
                      </button>

                    </div>

                    <p className="mt-2 text-xs text-gray-400">
                      Mínimo {MIN_PASSWORD} caracteres. Con
                      contraseña, el cliente puede entrar a su
                      catálogo.
                      {editando &&
                        " Al cambiarla se cierran sus sesiones abiertas."}
                    </p>

                  </div>

                  {/* ESTADO */}
                  {editando ? (

                    <div>

                      <label
                        htmlFor="status"
                        className={estiloLabel}
                      >
                        Estado
                      </label>

                      {form.status === "BLOCKED" ? (

                        <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                          Bloqueado. Solo el administrador
                          puede cambiar su estado.
                        </p>

                      ) : (

                        <select
                          id="status"
                          value={form.status}
                          onChange={(e) =>
                            cambiar("status", e.target.value)
                          }
                          className={`${estiloInput} cursor-pointer`}
                        >
                          <option
                            value="ACTIVE"
                            className="bg-[#29312D] text-white"
                          >
                            Activo
                          </option>

                          <option
                            value="SUSPENDED"
                            className="bg-[#29312D] text-white"
                          >
                            Inactivo
                          </option>
                        </select>

                      )}

                      <p className="mt-2 text-xs text-gray-400">
                        Un cliente inactivo no puede recibir
                        ventas ni entrar al sistema.
                      </p>

                    </div>

                  ) : (

                    <p className="text-xs text-gray-400 self-center">
                      El cliente queda activo. Si no le pones
                      contraseña, no podrá entrar al sistema
                      hasta que se le asigne una.
                    </p>

                  )}

                </div>
              </section>

              {/* ERROR */}
              {error && (

                <p
                  role="alert"
                  className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl p-3"
                >
                  {error}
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
                  {enviando
                    ? "Guardando..."
                    : editando
                      ? "Guardar cambios"
                      : "+ Agregar Cliente"}
                </button>

              </div>

            </form>

          )}

        </div>
      </div>
    </div>
  );
}
