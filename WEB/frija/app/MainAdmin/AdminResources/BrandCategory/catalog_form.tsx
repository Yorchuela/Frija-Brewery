"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

const LISTA = "/MainAdmin/AdminResources/BrandCategory";

// Lo único que cambia entre marcas y categorías: la ruta de la API,
// el segundo campo y los textos.
const CONFIG = {
  marca: {
    ruta: "/brands",
    singular: "Marca",
    articulo: "la marca",
    indefinido: "una marca",
    maxNombre: 60,
    campo: "country_of_origin",
    etiquetaCampo: "País de origen",
    maxCampo: 50,
    campoObligatorio: true,
  },
  categoria: {
    ruta: "/categories",
    singular: "Categoría",
    articulo: "la categoría",
    indefinido: "una categoría",
    maxNombre: 40,
    campo: "description",
    etiquetaCampo: "Descripción",
    maxCampo: 150,
    campoObligatorio: false,
  },
} as const;

export type TipoCatalogo = keyof typeof CONFIG;

interface Formulario {
  name: string;
  detalle: string;
  status: string;
}

const VACIO: Formulario = { name: "", detalle: "", status: "ACTIVE" };

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

interface Props {
  tipo: TipoCatalogo;
  // Sin id se crea un registro nuevo; con id se edita el existente.
  id?: string;
}

export default function FormularioCatalogo({ tipo, id }: Props) {
  const router = useRouter();
  const cfg = CONFIG[tipo];
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(editando ? null : VACIO);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  // Mensajes de la API traducidos para el usuario.
  const traducir = (mensaje?: string): string => {
    if (!mensaje) return "No se pudieron guardar los cambios.";
    if (mensaje === "Record already exists") {
      return `Ya existe ${cfg.indefinido} con ese nombre.`;
    }
    if (mensaje.startsWith("Only ADMIN")) {
      return "Solo un administrador puede agregar o modificar marcas y categorías.";
    }
    if (mensaje === "name is required") return "El nombre es obligatorio.";
    if (mensaje === "country_of_origin is required") {
      return "El país de origen es obligatorio.";
    }
    return mensaje;
  };

  // Al editar, cargar los datos actuales.
  useEffect(() => {
    if (!editando) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}${cfg.ruta}/${id}`, {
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
          throw new Error(`${cfg.singular} no encontrada.`);
        }

        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.data) {
          throw new Error(resultado.error || `No se pudo cargar ${cfg.articulo}.`);
        }

        const d = resultado.data;
        setForm({
          name: d.name,
          detalle: d[cfg.campo] ?? "",
          status: d.status,
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorCarga(
          err instanceof Error ? err.message : `No se pudo cargar ${cfg.articulo}.`
        );
      });

    return () => controller.abort();
  }, [editando, id, router, cfg]);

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

    const datos = {
      name: form.name.trim(),
      // La descripción vacía se guarda como NULL.
      [cfg.campo]: form.detalle.trim() || (cfg.campoObligatorio ? "" : null),
      status: form.status,
    };

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando ? `${API_URL}${cfg.ruta}/${id}` : `${API_URL}${cfg.ruta}`,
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
        throw new Error(traducir(resultado.error));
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

  const titulo = `${editando ? "Modificar" : "Agregar"} ${cfg.singular}`;
  const subtitulo = editando
    ? form?.name || `Actualiza los datos de ${cfg.articulo}`
    : `Registra ${cfg.indefinido} nueva en el sistema`;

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
                &larr; Volver a Marcas y Categorías
              </Link>
            </div>
          ) : !form ? (
            <p className="p-8 text-sm text-gray-400">Cargando...</p>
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
                      maxLength={cfg.maxNombre}
                      value={form.name}
                      onChange={(e) => cambiar("name", e.target.value)}
                      placeholder={`Ingresa el nombre de ${cfg.articulo}`}
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="detalle" className={estiloLabel}>
                      {cfg.etiquetaCampo}{" "}
                      {cfg.campoObligatorio && (
                        <span className="text-[#D9A441]">*</span>
                      )}
                    </label>
                    <input
                      id="detalle"
                      type="text"
                      required={cfg.campoObligatorio}
                      maxLength={cfg.maxCampo}
                      value={form.detalle}
                      onChange={(e) => cambiar("detalle", e.target.value)}
                      placeholder={`Ingresa ${cfg.etiquetaCampo.toLowerCase()}`}
                      className={estiloInput}
                    />
                  </div>
                </div>
              </section>

              {/* ESTADO (solo al editar) */}
              {editando && (
                <>
                  <div className="border-t border-white/10" />

                  <section>
                    <h2 className={estiloSeccion}>Estado</h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                          <option value="ACTIVE" className="bg-[#29312D] text-white">
                            Activa
                          </option>
                          <option value="INACTIVE" className="bg-[#29312D] text-white">
                            Inactiva
                          </option>
                        </select>
                      </div>
                    </div>
                  </section>
                </>
              )}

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
                      : `+ Agregar ${cfg.singular}`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
