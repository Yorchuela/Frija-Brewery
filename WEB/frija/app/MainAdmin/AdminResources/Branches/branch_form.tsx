"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

const LISTA = "/MainAdmin/AdminResources/Branches";

// Si la API no contesta en este tiempo, se avisa en vez de esperar para siempre.
const TIEMPO_LIMITE_MS = 15000;

const ESTADOS: { valor: string; etiqueta: string }[] = [
  { valor: "ACTIVE", etiqueta: "Activa" },
  { valor: "INACTIVE", etiqueta: "Inactiva" },
  { valor: "CLOSED", etiqueta: "Cerrada" },
];

interface Formulario {
  name: string;
  city: string;
  address: string;
  phone: string;
  status: string;
}

const VACIO: Formulario = {
  name: "",
  city: "",
  address: "",
  phone: "",
  status: "ACTIVE",
};

// Mensajes de la API traducidos para el usuario.
const MENSAJES_API: Record<string, string> = {
  "Only ADMIN can modify branches":
    "Solo un administrador puede agregar o modificar sucursales.",
  "name is required": "El nombre es obligatorio.",
  "city is required": "La ciudad es obligatoria.",
  "address is required": "La dirección es obligatoria.",
  "phone must be 15 chars max": "El teléfono admite máximo 15 caracteres.",
};

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

interface Props {
  // Sin id se crea una sucursal nueva; con id se edita la existente.
  id?: string;
}

export default function FormularioSucursal({ id }: Props) {
  const router = useRouter();
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(editando ? null : VACIO);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  // Al editar, cargar los datos actuales de la sucursal.
  useEffect(() => {
    if (!editando) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/branches/${id}`, {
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
          throw new Error("La sucursal no existe.");
        }

        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.data) {
          throw new Error(resultado.error || "No se pudo cargar la sucursal.");
        }

        const s = resultado.data;
        setForm({
          name: s.name,
          city: s.city,
          address: s.address,
          phone: s.phone ?? "",
          status: s.status,
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorCarga(
          err instanceof Error ? err.message : "No se pudo cargar la sucursal."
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

    // El teléfono vacío se guarda como NULL.
    const datos = {
      name: form.name.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      phone: form.phone.trim() || null,
      status: form.status,
    };

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando ? `${API_URL}/branches/${id}` : `${API_URL}/branches`,
        {
          method: editando ? "PATCH" : "POST",
          headers: authHeaders(token),
          body: JSON.stringify(datos),
          // Sin límite, si la API se atora el botón se queda en "Guardando..."
          signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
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
        err instanceof DOMException && err.name === "TimeoutError"
          ? "El servidor no respondió a tiempo y los cambios no se guardaron. Revisa que la API esté encendida e inténtalo de nuevo."
          : err instanceof TypeError
            ? "No hay conexión con el servidor; los cambios no se guardaron."
            : err instanceof Error
              ? err.message
              : "No se pudieron guardar los cambios."
      );
      setEnviando(false);
    }
  };

  const titulo = editando ? "Modificar Sucursal" : "Agregar Sucursal";
  const subtitulo = editando
    ? form?.name || "Actualiza los datos de la sucursal"
    : "Registra una nueva sucursal en el sistema";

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
                &larr; Volver a Sucursales
              </Link>
            </div>
          ) : !form ? (
            <p className="p-8 text-sm text-gray-400">Cargando sucursal...</p>
          ) : (
            <form onSubmit={guardar} className="p-8 space-y-7">
              {/* INFORMACIÓN GENERAL */}
              <section>
                <h2 className={estiloSeccion}>Información general</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="name" className={estiloLabel}>
                      Nombre <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="name"
                      type="text"
                      required
                      maxLength={50}
                      value={form.name}
                      onChange={(e) => cambiar("name", e.target.value)}
                      placeholder="Ingresa el nombre de la sucursal"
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
                  {editando ? "Ubicación y estado" : "Ubicación de la sucursal"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="city" className={estiloLabel}>
                      Ciudad <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="city"
                      type="text"
                      required
                      maxLength={50}
                      value={form.city}
                      onChange={(e) => cambiar("city", e.target.value)}
                      placeholder="Ingresa la ciudad"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="address" className={estiloLabel}>
                      Dirección <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="address"
                      type="text"
                      required
                      maxLength={150}
                      value={form.address}
                      onChange={(e) => cambiar("address", e.target.value)}
                      placeholder="Ingresa la dirección"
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
                      : "+ Agregar Sucursal"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
