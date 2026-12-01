"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

// Cambia estas rutas si esta pantalla vive en otro panel (p. ej. /MainAdmin).
const RUTA_INICIO = "/MainSeller";
const RUTA_PUNTO_DE_VENTA = "/MainSeller/PointOfSale";

// Ajusta estos campos a lo que devuelve tu endpoint GET /sales.
interface VentaAPI {
  sale_id: number | string;
  sale_date: string;
  customer_name?: string | null;
  total: number | string;
}

interface Venta {
  id: number | string;
  fecha: string;
  cliente: string;
  total: number;
}

const formatoMoneda = (valor: number) =>
  valor.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

const formatoFecha = (valor: string) => {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function HistorialVentas() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Obtener las ventas desde el backend
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    const cargarVentas = async () => {
      try {
        setCargando(true);
        setError("");

        if (!API_URL) {
          throw new Error("No se ha configurado NEXT_PUBLIC_API_URL.");
        }

        const respuesta = await fetch(`${API_URL}/sales`, {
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
          throw new Error(resultado.error || "No se pudieron obtener las ventas.");
        }

        if (!Array.isArray(resultado.data)) {
          throw new Error(
            "La respuesta de la API no contiene una lista de ventas válida."
          );
        }

        setVentas(
          (resultado.data as VentaAPI[]).map((v) => ({
            id: v.sale_id,
            fecha: v.sale_date,
            cliente: v.customer_name ?? "Público general",
            total: Number(v.total),
          }))
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar las ventas."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarVentas();

    return () => controller.abort();
  }, [router]);

  // Filtrar ventas por folio, cliente o fecha
  const termino = busqueda.toLowerCase();
  const ventasFiltradas = ventas.filter(
    (venta) =>
      String(venta.id).includes(termino) ||
      venta.cliente.toLowerCase().includes(termino) ||
      formatoFecha(venta.fecha).toLowerCase().includes(termino)
  );

  const totalFiltrado = ventasFiltradas.reduce((acc, v) => acc + v.total, 0);

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">

        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Historial de Ventas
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
              &gt; Historial de Ventas
            </p>
          </div>

          {/* BUSCADOR */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar venta"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />
          </div>
        </div>

        {/* TABLA DE VENTAS */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">

              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6 w-2/12">
                    Folio
                  </th>

                  <th className="py-3 px-6 w-3/12">
                    Fecha
                  </th>

                  <th className="py-3 px-6 w-4/12">
                    Cliente
                  </th>

                  <th className="py-3 px-6 w-3/12 text-right">
                    Total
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
                      Cargando ventas...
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

                /* SIN VENTAS */
                ) : ventas.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No hay ventas registradas.
                    </td>
                  </tr>

                /* SIN COINCIDENCIAS */
                ) : ventasFiltradas.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No se encontraron ventas con &ldquo;{busqueda}&rdquo;.
                    </td>
                  </tr>

                /* MOSTRAR VENTAS */
                ) : (
                  ventasFiltradas.map((venta) => (
                    <tr
                      key={venta.id}
                      className="border-b border-gray-800/80 bg-[#323933] hover:bg-[#3a423b] transition-colors"
                    >
                      <td className="py-3.5 px-6 text-sm font-medium text-gray-100">
                        #{venta.id}
                      </td>
                      <td className="py-3.5 px-6 text-sm text-gray-300">
                        {formatoFecha(venta.fecha)}
                      </td>
                      <td className="py-3.5 px-6 text-sm text-gray-100">
                        {venta.cliente}
                      </td>
                      <td className="py-3.5 px-6 text-sm text-gray-100 text-right">
                        {formatoMoneda(venta.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              {/* RESUMEN */}
              {!cargando && !error && ventasFiltradas.length > 0 && (
                <tfoot>
                  <tr className="bg-[#39423b] text-sm">
                    <td colSpan={3} className="py-3 px-6 text-gray-300">
                      {ventasFiltradas.length}{" "}
                      {ventasFiltradas.length === 1 ? "venta" : "ventas"}
                    </td>
                    <td className="py-3 px-6 text-right font-semibold text-[#d9a441]">
                      {formatoMoneda(totalFiltrado)}
                    </td>
                  </tr>
                </tfoot>
              )}

            </table>
          </div>
        </div>

      </main>
    </div>
  );
}