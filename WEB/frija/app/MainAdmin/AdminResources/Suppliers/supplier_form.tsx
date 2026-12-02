"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

const LISTA = "/MainAdmin/AdminResources/Suppliers";

const ESTADOS: { valor: string; etiqueta: string }[] = [
  { valor: "ACTIVE", etiqueta: "Activo" },
  { valor: "INACTIVE", etiqueta: "Inactivo" },
  { valor: "SUSPENDED", etiqueta: "Suspendido" },
];

interface Formulario {
  company_name: string;
  contact: string;
  email: string;
  phone: string;
  country: string;
  status: string;
}

const VACIO: Formulario = {
  company_name: "",
  contact: "",
  email: "",
  phone: "",
  country: "",
  status: "ACTIVE",
};

// Mensajes de la API traducidos para el usuario.
const MENSAJES_API: Record<string, string> = {
  "Only ADMIN can modify suppliers":
    "Solo un administrador puede agregar o modificar proveedores.",
  "email must be a valid email address": "El correo no tiene un formato válido.",
  "company_name is required": "El nombre de la empresa es obligatorio.",
  "country is required": "El país es obligatorio.",
  "phone must be 15 chars max": "El teléfono admite máximo 15 caracteres.",
};

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

interface Props {
  // Sin id se crea un proveedor nuevo; con id se edita el existente.
  id?: string;
}

export default function FormularioProveedor({ id }: Props) {
  const router = useRouter();
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(editando ? null : VACIO);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  // Al editar, cargar los datos actuales del proveedor.
  useEffect(() => {
    if (!editando) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/suppliers/${id}`, {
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
        if (respuesta.status === 404) {
          throw new Error("El proveedor no existe.");
        }

        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.data) {
          throw new Error(resultado.error || "No se pudo cargar el proveedor.");
        }

        const p = resultado.data;
        setForm({
          company_name: p.company_name,
          contact: p.contact ?? "",
          email: p.email ?? "",
          phone: p.phone ?? "",
          country: p.country,
          status: p.status,
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorCarga(
          err instanceof Error ? err.message : "No se pudo cargar el proveedor."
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

    // Los campos opcionales vacíos se guardan como NULL.
    const datos = {
      company_name: form.company_name.trim(),
      contact: form.contact.trim() || null,
      email: form.email.trim().toLowerCase() || null,
      phone: form.phone.trim() || null,
      country: form.country.trim(),
      status: form.status,
    };

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando ? `${API_URL}/suppliers/${id}` : `${API_URL}/suppliers`,
        {
          method: editando ? "PATCH" : "POST",
          headers: authHeaders(token),
          body: JSON.stringify(datos),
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
            "No se pudieron guardar los cambios."
        );
      }

      // Next.js conserva esta pantalla oculta al volver a la lista: sin esto el
      // botón aparece congelado en "Guardando..." al reabrirla.
      setEnviando(false);
      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron guardar los cambios."
      );
      setEnviando(false);
    }
  };

  const titulo = editando ? "Modificar Proveedor" : "Agregar Proveedor";
  const subtitulo = editando
    ? form?.company_name || "Actualiza los datos del proveedor"
    : "Registra un nuevo proveedor en el sistema";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      {/* Ventana flotante */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        {/* Encabezado */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              {editando ? "✎" : "+"}
            </div>

            <div>
              <h1 className="text-xl font-semibold">{titulo}</h1>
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
          {errorCarga ? (
            <div className="p-8 flex flex-col items-start gap-4">
              <p role="alert" className="text-sm text-red-400">
                {errorCarga}
              </p>
              <Link
                href={LISTA}
                className="text-sm text-gray-300 hover:text-[#D9A441] transition-colors"
              >
                &larr; Volver a Proveedores
              </Link>
            </div>
          ) : !form ? (
            <p className="p-8 text-sm text-gray-400">Cargando proveedor...</p>
          ) : (
            <form onSubmit={guardar} className="p-8 space-y-7">
              {/* INFORMACIÓN GENERAL */}
              <section>
                <h2 className={estiloSeccion}>Información general</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="company_name" className={estiloLabel}>
                      Empresa <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="company_name"
                      type="text"
                      required
                      maxLength={100}
                      value={form.company_name}
                      onChange={(e) => cambiar("company_name", e.target.value)}
                      placeholder="Ingresa el nombre de la empresa"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="contact" className={estiloLabel}>
                      Persona de contacto
                    </label>
                    <input
                      id="contact"
                      type="text"
                      maxLength={100}
                      value={form.contact}
                      onChange={(e) => cambiar("contact", e.target.value)}
                      placeholder="Ingresa el nombre del contacto"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className={estiloLabel}>
                      Correo electrónico
                    </label>
                    <input
                      id="email"
                      type="email"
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
                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* UBICACIÓN Y ESTADO */}
              <section>
                <h2 className={estiloSeccion}>
                  {editando ? "Ubicación y estado" : "Ubicación del proveedor"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="country" className={estiloLabel}>
                      País <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="country"
                      type="text"
                      required
                      maxLength={50}
                      value={form.country}
                      onChange={(e) => cambiar("country", e.target.value)}
                      placeholder="Ingresa el país"
                      className={estiloInput}
                    />
                  </div>

                  {editando && (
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
                  )}
                </div>
              </section>

              {/* MENSAJE DE ERROR */}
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
                      : "+ Agregar Proveedor"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
