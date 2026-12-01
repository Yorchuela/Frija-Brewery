"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

// Cambia estas rutas si esta pantalla vive en otro panel (p. ej. /MainAdmin).
const RUTA_INICIO = "/MainSeller";
const RUTA_PUNTO_DE_VENTA = "/MainSeller";

// Campos que devuelve GET /shipments (ver backend/php/Models/Shipment.php).
interface EnvioAPI {
  shipment_id: number;
  customer_name: string | null;
  delivery_address: string | null;
  status: string;
}

interface Envio {
  id: number | string;
  cliente: string;
  destino: string;
  estado: string;
}

// Valores del estado en la base (shipments.status), con su nombre en pantalla.
const ESTADOS: Record<string, string> = {
  PENDING: "Pendiente",
  PREPARING: "Preparando",
  SHIPPED: "En camino",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

// Solo se puede cancelar un envío que aún no sale (la API aplica la misma regla).
const puedeCancelar = (estado: string) =>
  estado === "PENDING" || estado === "PREPARING";

const colorEstado = (estado: string) => {
  if (estado === "CANCELLED") return "text-red-500";
  if (estado === "DELIVERED") return "text-green-400";
  if (estado === "SHIPPED") return "text-[#d9a441]";
  if (estado === "PREPARING") return "text-sky-300";
  return "text-gray-300";
};

interface FilaProps {
  envio: Envio;
  cancelando: boolean;
  onCancelar: (id: number | string) => void;
}

function EnvioBloque({ envio, cancelando, onCancelar }: FilaProps) {
  const [confirmando, setConfirmando] = useState(false);
  const cancelado = envio.estado === "CANCELLED";

  return (
    <tr
      data-envio-id={envio.id}
      className={`border-b border-gray-800/80 transition-colors ${
        cancelado
          ? "bg-[#432c2d] hover:bg-[#4e3435]"
          : "bg-[#323933] hover:bg-[#3a423b]"
      }`}
    >
      {/* COLUMNA: Envío + Cliente */}
      <td className="py-3.5 px-6">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 rounded-full bg-[#202521] border border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-200 shrink-0">
            #{envio.id}
          </div>
          <span className="text-sm font-medium text-gray-100">
            {envio.cliente}
          </span>
        </div>
      </td>

      {/* COLUMNA: Destino */}
      <td className="py-3.5 px-6 text-sm text-gray-300">{envio.destino}</td>

      {/* COLUMNA: Estado */}
      <td className={`py-3.5 px-6 text-sm font-medium ${colorEstado(envio.estado)}`}>
        {ESTADOS[envio.estado] ?? envio.estado}
      </td>

      {/* COLUMNA: Acciones */}
      <td className="py-3.5 px-6">
        {!puedeCancelar(envio.estado) ? (
          <span className="text-sm text-gray-600">—</span>
        ) : confirmando ? (
          <span className="inline-flex items-center gap-3 text-sm">
            <span className="text-gray-300">¿Cancelar?</span>
            <button
              type="button"
              disabled={cancelando}
              onClick={() => onCancelar(envio.id)}
              className="font-medium text-red-400 hover:text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {cancelando ? "Cancelando..." : "Sí"}
            </button>
            <button
              type="button"
              disabled={cancelando}
              onClick={() => setConfirmando(false)}
              className="text-gray-300 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              No
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            className="inline-flex items-center gap-2 text-sm text-gray-300 hover:text-red-400 transition-colors cursor-pointer"
          >
            {/* Icono de cancelar */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              className="w-4 h-4"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" strokeLinejoin="round" d="m9 9 6 6m0-6-6 6" />
            </svg>
            <span>Cancelar</span>
          </button>
        )}
      </td>
    </tr>
  );
}

export default function TablaEnvios() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [errorAccion, setErrorAccion] = useState("");
  const [cancelandoId, setCancelandoId] = useState<number | string | null>(null);

  // Obtener los envíos desde el backend
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    const cargarEnvios = async () => {
      try {
        setCargando(true);
        setError("");

        if (!API_URL) {
          throw new Error("No se ha configurado NEXT_PUBLIC_API_URL.");
        }

        const respuesta = await fetch(`${API_URL}/shipments`, {
          method: "GET",
          headers: authHeaders(token),
          cache: "no-store",
          signal: controller.signal,
        });

        if (respuesta.status === 401) {
          clearSession();
          router.replace("/");
          return;
        }

        const resultado = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok) {
          throw new Error(resultado.error || "No se pudieron obtener los envíos.");
        }

        if (!Array.isArray(resultado.data)) {
          throw new Error(
            "La respuesta de la API no contiene una lista de envíos válida."
          );
        }

        setEnvios(
          (resultado.data as EnvioAPI[]).map((e) => ({
            id: e.shipment_id,
            cliente: e.customer_name ?? "Sin cliente",
            destino: e.delivery_address ?? "—",
            estado: e.status,
          }))
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los envíos."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarEnvios();

    return () => controller.abort();
  }, [router]);

  // Cancelar un envío (cambia su estado a CANCELLED)
  const cancelarEnvio = async (id: number | string) => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    setCancelandoId(id);
    setErrorAccion("");

    try {
      const respuesta = await fetch(`${API_URL}/shipments/${id}`, {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify({ status: "CANCELLED" }),
      });

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo cancelar el envío.");
      }

      setEnvios((prev) =>
        prev.map((e) => (e.id === id ? { ...e, estado: "CANCELLED" } : e))
      );
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "No se pudo cancelar el envío."
      );
    } finally {
      setCancelandoId(null);
    }
  };

  // Filtrar envíos por cliente, destino, estado o número
  const termino = busqueda.toLowerCase();
  const enviosFiltrados = envios.filter(
    (envio) =>
      envio.cliente.toLowerCase().includes(termino) ||
      envio.destino.toLowerCase().includes(termino) ||
      (ESTADOS[envio.estado] ?? envio.estado).toLowerCase().includes(termino) ||
      String(envio.id).includes(termino)
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">

        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Envíos
            </h1>

            <p className="text-sm italic text-gray-400 mt-1">
              <Link
                href={RUTA_INICIO}
                className="hover:text-[#d9a441] transition-colors"
              >
                Inicio
              </Link>{" "}
              &gt;{" "}
              <Link
                href={RUTA_PUNTO_DE_VENTA}
                className="hover:text-[#d9a441] transition-colors"
              >
                Punto de Venta
              </Link>{" "}
              &gt; Envíos
            </p>
          </div>

          {/* BUSCADOR */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar envío"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />
          </div>
        </div>

        {errorAccion && (
          <p role="alert" className="mb-4 text-sm font-medium text-red-400">
            {errorAccion}
          </p>
        )}

        {/* TABLA DE ENVÍOS */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">

              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6 w-4/12">
                    Cliente
                  </th>

                  <th className="py-3 px-6 w-3/12">
                    Destino
                  </th>

                  <th className="py-3 px-6 w-2/12">
                    Estado
                  </th>

                  <th className="py-3 px-6 w-3/12">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody>
                {/* CARGANDO */}
                {cargando ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      Cargando envíos...
                    </td>
                  </tr>

                /* ERROR */
                ) : error ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-red-400"
                    >
                      {error}
                    </td>
                  </tr>

                /* SIN ENVÍOS */
                ) : envios.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No hay envíos registrados.
                    </td>
                  </tr>

                /* SIN COINCIDENCIAS */
                ) : enviosFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No se encontraron envíos con &ldquo;{busqueda}&rdquo;.
                    </td>
                  </tr>

                /* MOSTRAR ENVÍOS */
                ) : (
                  enviosFiltrados.map((envio) => (
                    <EnvioBloque
                      key={envio.id}
                      envio={envio}
                      cancelando={cancelandoId === envio.id}
                      onCancelar={cancelarEnvio}
                    />
                  ))
                )}
              </tbody>

            </table>
          </div>
        </div>

      </main>
    </div>
  );
}
