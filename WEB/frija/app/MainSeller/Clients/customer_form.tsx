"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import { apiGet, ClienteAPI, esCancelacion, SesionExpirada } from "@/lib/api";

const LISTA = "/MainSeller/Clients";

interface Formulario {
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string;
  email: string;
  phone: string;
  // ACTIVE o SUSPENDED; BLOCKED solo lo cambia el administrador
  status: string;
  // Opcional. Vacía: sin acceso (alta) o sin cambio (edición)
  password: string;
}

const MIN_PASSWORD = 8;
// Si la API no responde en este tiempo, se muestra un error en vez de
// quedarse en "Guardando...".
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

// Mensajes de la API traducidos para el vendedor.
const MENSAJES_API: Record<string, string> = {
  "Email already exists": "Ese correo ya está registrado.",
  "email must be a valid email address": "El correo no tiene un formato válido.",
  "first_name is required": "El nombre es obligatorio.",
  "paternal_last_name is required": "El apellido paterno es obligatorio.",
  "email is required": "El correo es obligatorio.",
  "phone must be 15 chars max": "El teléfono admite máximo 15 caracteres.",
  "password must be at least 8 characters":
    "La contraseña debe tener al menos 8 caracteres.",
  "Only ADMIN can block a customer": "Solo el administrador puede bloquear clientes.",
  "Only ADMIN can change the status of a blocked customer":
    "Este cliente está bloqueado: solo el administrador puede cambiar su estado.",
  "Only SALES and ADMIN users can manage customers":
    "Tu usuario no puede registrar ni modificar clientes.",
};

const estiloInput =
  "w-full bg-[#4c514d] text-white text-sm px-4 py-2.5 rounded-lg border border-transparent focus:border-[#d9a441] focus:outline-none transition-colors";

interface Props {
  // Sin id se registra un cliente nuevo; con id se corrigen sus datos.
  id?: string;
}

export default function FormularioCliente({ id }: Props) {
  const router = useRouter();
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(editando ? null : VACIO);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [verPassword, setVerPassword] = useState(false);

  // Al editar, cargar los datos actuales del cliente.
  useEffect(() => {
    if (!editando) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    apiGet<ClienteAPI>(`/customers/${id}`, token, controller.signal)
      .then((c) =>
        setForm({
          first_name: c.first_name,
          paternal_last_name: c.paternal_last_name,
          maternal_last_name: c.maternal_last_name ?? "",
          email: c.email,
          phone: c.phone ?? "",
          status: c.status,
          password: "",
        })
      )
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setErrorCarga(
          err instanceof Error && err.message === "Customer not found"
            ? "El cliente no existe."
            : err instanceof Error
              ? err.message
              : "No se pudo cargar el cliente."
        );
      });

    return () => controller.abort();
  }, [editando, id, router]);

  const cambiar = (campo: keyof Formulario, valor: string) => {
    setForm((prev) => (prev ? { ...prev, [campo]: valor } : prev));
    if (error) setError("");
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    if (form.password && form.password.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }

    // La API recorta espacios y guarda los opcionales vacíos como NULL.
    const datos: Record<string, string> = {
      first_name: form.first_name,
      paternal_last_name: form.paternal_last_name,
      maternal_last_name: form.maternal_last_name,
      email: form.email,
      phone: form.phone,
    };
    // Un cliente nuevo siempre queda activo; un bloqueado no cambia de estado.
    if (editando && form.status !== "BLOCKED") {
      datos.status = form.status;
    }
    // La contraseña solo se manda si se escribió una.
    if (form.password) {
      datos.password = form.password;
    }

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando ? `${API_URL}/customers/${id}` : `${API_URL}/customers`,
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
          (mensaje && MENSAJES_API[mensaje]) || mensaje || "No se pudieron guardar los datos."
        );
      }

      // Next.js conserva esta pantalla oculta al volver a la lista: sin esto el
      // botón aparece congelado en "Guardando..." al reabrirla.
      setEnviando(false);
      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "TimeoutError"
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

  const titulo = editando ? "Modificar Cliente" : "Agregar Cliente";

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">{titulo}</h1>

        <p className="text-sm italic text-gray-500">
          <Link href={LISTA} className="hover:text-[#b8862a] transition-colors">
            Clientes
          </Link>{" "}
          &gt;{" "}
          {editando ? (form ? `${form.first_name} ${form.paternal_last_name}` : "...") : "Nuevo"}
        </p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full">
        {errorCarga ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-red-400">{errorCarga}</p>
            <Link href={LISTA} className="text-sm text-gray-300 hover:text-[#d9a441] transition-colors">
              &larr; Volver a Clientes
            </Link>
          </div>
        ) : !form ? (
          <p className="text-sm text-gray-400">Cargando cliente...</p>
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-10 mt-2">
            {/* BLOQUE 1: Nombre y apellidos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-6">
              <div>
                <label htmlFor="first_name" className="block text-sm font-medium text-gray-200 mb-2">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="first_name"
                  type="text"
                  required
                  maxLength={50}
                  value={form.first_name}
                  onChange={(e) => cambiar("first_name", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div>
                <label htmlFor="paternal_last_name" className="block text-sm font-medium text-gray-200 mb-2">
                  Apellido paterno <span className="text-red-500">*</span>
                </label>
                <input
                  id="paternal_last_name"
                  type="text"
                  required
                  maxLength={50}
                  value={form.paternal_last_name}
                  onChange={(e) => cambiar("paternal_last_name", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div>
                <label htmlFor="maternal_last_name" className="block text-sm font-medium text-gray-200 mb-2">
                  Apellido materno
                </label>
                <input
                  id="maternal_last_name"
                  type="text"
                  maxLength={50}
                  value={form.maternal_last_name}
                  onChange={(e) => cambiar("maternal_last_name", e.target.value)}
                  className={estiloInput}
                />
              </div>
            </div>

            {/* BLOQUE 2: Contacto */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-200 mb-2">
                  Correo <span className="text-red-500">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  maxLength={100}
                  value={form.email}
                  onChange={(e) => cambiar("email", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-200 mb-2">
                  Teléfono
                </label>
                <input
                  id="phone"
                  type="tel"
                  maxLength={15}
                  value={form.phone}
                  onChange={(e) => cambiar("phone", e.target.value)}
                  className={estiloInput}
                />
              </div>
            </div>

            {/* BLOQUE 3: Contraseña (opcional) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-200 mb-2">
                  {editando ? "Nueva contraseña" : "Contraseña"}
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={verPassword ? "text" : "password"}
                    autoComplete="new-password"
                    maxLength={255}
                    value={form.password}
                    onChange={(e) => cambiar("password", e.target.value)}
                    placeholder={editando ? "Déjala vacía para no cambiarla" : "Opcional"}
                    className={`${estiloInput} pr-24 placeholder:text-gray-400 placeholder:italic`}
                  />
                  <button
                    type="button"
                    onClick={() => setVerPassword((v) => !v)}
                    className="absolute inset-y-0 right-3 my-auto h-7 px-2 text-xs text-gray-300 hover:text-[#d9a441] transition-colors cursor-pointer"
                  >
                    {verPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-gray-400">
                  Mínimo {MIN_PASSWORD} caracteres. Con contraseña, el cliente puede entrar a su catálogo.
                  {editando && " Al cambiarla se cierran sus sesiones abiertas."}
                </p>
              </div>
            </div>

            {/* BOTONES */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              {editando ? (
                <div className="w-full md:w-72">
                  <label htmlFor="status" className="block text-sm font-medium text-gray-200 mb-2">
                    Estado
                  </label>
                  {form.status === "BLOCKED" ? (
                    <p className="text-sm text-red-400">
                      Bloqueado. Solo el administrador puede cambiar su estado.
                    </p>
                  ) : (
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) => cambiar("status", e.target.value)}
                      className="w-full bg-[#d9a441] hover:bg-[#e3b14f] text-[#1f2420] text-sm font-medium px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors cursor-pointer"
                    >
                      <option value="ACTIVE">Activo</option>
                      <option value="SUSPENDED">Inactivo</option>
                    </select>
                  )}
                  <p className="mt-2 text-xs text-gray-400">
                    Un cliente inactivo no puede recibir ventas ni entrar al sistema.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-gray-400 max-w-md">
                  El cliente queda activo. Si no le pones contraseña, no podrá entrar al sistema hasta que se le asigne una.
                </p>
              )}

              <div className="flex flex-col items-end gap-3">
                {error && (
                  <p role="alert" className="text-sm font-medium text-red-400">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => router.push(LISTA)}
                    className="text-sm font-medium text-gray-200 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={enviando}
                    className="bg-[#d9a441] hover:bg-[#e3b14f] disabled:opacity-60 text-[#1f2420] font-medium text-sm px-8 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                  >
                    {enviando ? "Guardando..." : editando ? "Guardar cambios" : "+ Agregar"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
