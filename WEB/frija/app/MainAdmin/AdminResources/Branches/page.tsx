"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SucursalBloque, { Sucursal } from "./branches_list";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

// Estructura que devuelve GET /branches
interface SucursalAPI {
  branch_id: number;
  name: string;
  city: string;
  address: string;
  phone: string | null;
  status: string;
}

export default function TablaSucursales() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/branches`, {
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

        if (!respuesta.ok || !Array.isArray(resultado.data)) {
          throw new Error(
            resultado.error || "No se pudieron obtener las sucursales."
          );
        }

        setSucursales(
          (resultado.data as SucursalAPI[]).map((s) => ({
            id: s.branch_id,
            nombre: s.name,
            ciudad: s.city,
            direccion: s.address,
            telefono: s.phone ?? "",
            estado: s.status,
          }))
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar las sucursales."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  const texto = busqueda.toLowerCase();
  const sucursalesFiltradas = sucursales.filter(
    (s) =>
      s.nombre.toLowerCase().includes(texto) ||
      s.ciudad.toLowerCase().includes(texto) ||
      s.direccion.toLowerCase().includes(texto)
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO: Título + Breadcrumb a la izquierda, Buscador + Botón a la derecha */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Sucursales</h1>
            <p className="text-sm italic text-gray-400 mt-1">
              <Link
                href="/MainAdmin"
                className="hover:text-[#d9a441] transition-colors"
              >
                Inicio
              </Link>{" "}
              &gt;{" "}
              <Link
                href="/MainAdmin/AdminResources"
                className="hover:text-[#d9a441] transition-colors"
              >
                Administración
              </Link>{" "}
              &gt; Sucursales
            </p>
          </div>

          {/* Barra de búsqueda y botón Agregar Sucursal */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar sucursal"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href="/MainAdmin/AdminResources/Branches/New"
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Sucursal
            </Link>
          </div>
        </div>

        {/* TABLA DE SUCURSALES */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6 w-3/12">Nombre</th>
                  <th className="py-3 px-6 w-2/12">Ciudad</th>
                  <th className="py-3 px-6 w-3/12">Dirección</th>
                  <th className="py-3 px-6 w-2/12">Teléfono</th>
                  <th className="py-3 px-6 w-2/12">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-gray-400">
                      Cargando sucursales...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : sucursales.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-gray-400">
                      No hay sucursales registradas en la base de datos.
                    </td>
                  </tr>
                ) : sucursalesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-gray-400">
                      No se encontraron sucursales con &quot;{busqueda}&quot;.
                    </td>
                  </tr>
                ) : (
                  sucursalesFiltradas.map((s) => (
                    <SucursalBloque
                      key={s.id}
                      {...s}
                      onEditar={(id) =>
                        router.push(`/MainAdmin/AdminResources/Branches/${id}`)
                      }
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
