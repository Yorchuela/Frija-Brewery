"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

const LISTA = "/Inicio/AdminResources/Branches";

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
  "w-full bg-[#4c514d] text-white text-sm px-4 py-2.5 rounded-lg border border-transparent focus:border-[#d9a441] focus:outline-none transition-colors";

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

      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron guardar los cambios."
      );
      setEnviando(false);
    }
  };

  const titulo = editando ? "Modificar Sucursal" : "Agregar Sucursal";

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">{titulo}</h1>

        <p className="text-sm italic text-gray-500">
          <Link href={LISTA} className="hover:text-[#b8862a] transition-colors">
            Sucursales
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
              &larr; Volver a Sucursales
            </Link>
          </div>
        ) : !form ? (
          <p className="text-sm text-gray-400">Cargando sucursal...</p>
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-10 mt-2">
            {/* BLOQUE 1: Nombre y ciudad */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-200 mb-2">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  maxLength={50}
                  value={form.name}
                  onChange={(e) => cambiar("name", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div>
                <label htmlFor="city" className="block text-sm font-medium text-gray-200 mb-2">
                  Ciudad <span className="text-red-500">*</span>
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  maxLength={50}
                  value={form.city}
                  onChange={(e) => cambiar("city", e.target.value)}
                  className={estiloInput}
                />
              </div>
            </div>

            {/* BLOQUE 2: Dirección y teléfono */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="address" className="block text-sm font-medium text-gray-200 mb-2">
                  Dirección <span className="text-red-500">*</span>
                </label>
                <input
                  id="address"
                  type="text"
                  required
                  maxLength={150}
                  value={form.address}
                  onChange={(e) => cambiar("address", e.target.value)}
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

            {/* BLOQUE 3: Estado y botones */}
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
                      {ESTADOS.map((s) => (
                        <option key={s.valor} value={s.valor}>
                          {s.etiqueta}
                        </option>
                      ))}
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
