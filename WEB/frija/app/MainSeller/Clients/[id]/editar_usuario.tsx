"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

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
};

function traducirError(error?: string): string {
  if (!error) return "No se pudieron guardar los cambios.";
  return MENSAJES_API[error] ?? error;
}

const estiloInput =
  "w-full bg-[#4c514d] text-white text-sm px-4 py-2.5 rounded-lg border border-transparent focus:border-[#d9a441] focus:outline-none transition-colors";

const estiloSelect =
  "w-full bg-[#d9a441] hover:bg-[#e3b14f] text-[#1f2420] text-sm font-medium px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors cursor-pointer";

export default function EditarUsuario() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [form, setForm] = useState<Formulario | null>(null);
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

    // Los campos opcionales vacíos se guardan como NULL.
    // La contraseña solo se envía si se escribió una nueva.
    const datos: Record<string, string | null> = {
      first_name: form.first_name.trim(),
      paternal_last_name: form.paternal_last_name.trim(),
      maternal_last_name: form.maternal_last_name.trim() || null,
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      role: form.role,
      status: form.status,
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

      router.push("/MainAdmin/AdminResources/Users");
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

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-medium tracking-tight">
            Modificar Usuario
          </h1>
        </div>

        <p className="text-sm italic text-gray-500">
          <Link
            href="/MainAdmin/AdminResources/Users"
            className="hover:text-[#b8862a] transition-colors"
          >
            Usuarios
          </Link>{" "}
          &gt; {form ? `${form.first_name} ${form.paternal_last_name}` : "..."}
        </p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full">
        {cargando ? (
          <p className="text-sm text-gray-400">Cargando usuario...</p>
        ) : errorCarga || !form ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-red-400">
              {errorCarga || "No se pudo cargar el usuario."}
            </p>
            <Link
              href="/MainAdmin/AdminResources/Users"
              className="text-sm text-gray-300 hover:text-[#d9a441] transition-colors"
            >
              &larr; Volver a Usuarios
            </Link>
          </div>
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-10 mt-2">
            {/* BLOQUE 1: Nombre y apellidos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div className="flex flex-col gap-6">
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
                    Apellido Paterno <span className="text-red-500">*</span>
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
              </div>

              <div>
                <label htmlFor="maternal_last_name" className="block text-sm font-medium text-gray-200 mb-2">
                  Apellido Materno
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

            {/* BLOQUE 2: Correo, teléfono y contraseña */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div className="flex flex-col gap-6">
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

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-200 mb-2">
                  Nueva contraseña
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => cambiar("password", e.target.value)}
                  placeholder="Déjala vacía para no cambiarla"
                  className={`${estiloInput} placeholder:text-gray-400 placeholder:italic`}
                />
                <p className="mt-2 text-xs text-gray-400">
                  Mínimo 8 caracteres.
                </p>
              </div>
            </div>

            {/* BLOQUE 3: Rol, estado y botones */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div className="w-full md:w-1/2 md:pr-8 grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="role" className="block text-sm font-medium text-gray-200 mb-2">
                    Rol <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="role"
                    value={form.role}
                    onChange={(e) => cambiar("role", e.target.value)}
                    className={estiloSelect}
                  >
                    {ROLES.map((r) => (
                      <option key={r.valor} value={r.valor}>
                        {r.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="status" className="block text-sm font-medium text-gray-200 mb-2">
                    Estado <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="status"
                    value={form.status}
                    onChange={(e) => cambiar("status", e.target.value)}
                    className={estiloSelect}
                  >
                    {ESTADOS.map((s) => (
                      <option key={s.valor} value={s.valor}>
                        {s.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col items-end gap-3">
                {feedback && (
                  <p
                    role="alert"
                    className={`text-sm font-medium ${
                      feedback.tipo === "error" ? "text-red-400" : "text-[#d9a441]"
                    }`}
                  >
                    {feedback.texto}
                  </p>
                )}

                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => router.push("/MainAdmin/AdminResources/Users")}
                    className="text-sm font-medium text-gray-200 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={enviando}
                    className="bg-[#d9a441] hover:bg-[#e3b14f] disabled:opacity-60 text-[#1f2420] font-medium text-sm px-8 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                  >
                    {enviando ? "Guardando..." : "Guardar cambios"}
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
