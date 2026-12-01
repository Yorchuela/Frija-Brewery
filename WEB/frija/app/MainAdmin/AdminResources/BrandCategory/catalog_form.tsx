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
  "w-full bg-[#4c514d] text-white text-sm px-4 py-2.5 rounded-lg border border-transparent focus:border-[#d9a441] focus:outline-none transition-colors";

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

      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron guardar los cambios."
      );
      setEnviando(false);
    }
  };

  const titulo = `${editando ? "Modificar" : "Agregar"} ${cfg.singular}`;

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">{titulo}</h1>

        <p className="text-sm italic text-gray-500">
          <Link href={LISTA} className="hover:text-[#b8862a] transition-colors">
            Marcas y Categorías
          </Link>{" "}
          &gt; {editando ? form?.name ?? "..." : "Nueva"}
        </p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full">
        {errorCarga ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-red-400">{errorCarga}</p>
            <Link
              href={LISTA}
              className="text-sm text-gray-300 hover:text-[#d9a441] transition-colors"
            >
              &larr; Volver a Marcas y Categorías
            </Link>
          </div>
        ) : !form ? (
          <p className="text-sm text-gray-400">Cargando...</p>
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-10 mt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-200 mb-2">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  maxLength={cfg.maxNombre}
                  value={form.name}
                  onChange={(e) => cambiar("name", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div>
                <label htmlFor="detalle" className="block text-sm font-medium text-gray-200 mb-2">
                  {cfg.etiquetaCampo}{" "}
                  {cfg.campoObligatorio && <span className="text-red-500">*</span>}
                </label>
                <input
                  id="detalle"
                  type="text"
                  required={cfg.campoObligatorio}
                  maxLength={cfg.maxCampo}
                  value={form.detalle}
                  onChange={(e) => cambiar("detalle", e.target.value)}
                  className={estiloInput}
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div className="w-full md:w-1/4">
                {editando && (
                  <>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-200 mb-2">
                      Estado <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) => cambiar("status", e.target.value)}
                      className="w-full bg-[#d9a441] hover:bg-[#e3b14f] text-[#1f2420] text-sm font-medium px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors cursor-pointer"
                    >
                      <option value="ACTIVE">Activa</option>
                      <option value="INACTIVE">Inactiva</option>
                    </select>
                  </>
                )}
              </div>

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
                    {enviando
                      ? "Guardando..."
                      : editando
                        ? "Guardar cambios"
                        : "+ Agregar"}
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
