"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProveedorBloque, { Proveedor } from "./suppliers_list";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

// Estructura que devuelve GET /suppliers
interface ProveedorAPI {
  supplier_id: number;
  company_name: string;
  contact: string | null;
  phone: string | null;
  email: string | null;
  country: string;
  status: string;
}

export default function TablaProveedores() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/suppliers`, {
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
            resultado.error || "No se pudieron obtener los proveedores."
          );
        }

        setProveedores(
          (resultado.data as ProveedorAPI[]).map((p) => ({
            id: p.supplier_id,
            nombre: p.company_name,
            contacto: p.contact ?? "",
            pais: p.country,
            estado: p.status,
          }))
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los proveedores."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  const texto = busqueda.toLowerCase();
  const proveedoresFiltrados = proveedores.filter(
    (p) =>
      p.nombre.toLowerCase().includes(texto) ||
      p.contacto.toLowerCase().includes(texto) ||
      p.pais.toLowerCase().includes(texto)
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO: Título + Breadcrumb a la izquierda, Buscador + Botón a la derecha */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Proveedores</h1>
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
              &gt; Proveedores
            </p>
          </div>

          {/* Barra de búsqueda y botón Agregar Proveedor */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar proveedor"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href="/MainAdmin/AdminResources/Suppliers/New"
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Proveedor
            </Link>
          </div>
        </div>

        {/* TABLA DE PROVEEDORES */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6 w-4/12">Empresa</th>
                  <th className="py-3 px-6 w-3/12">Contacto</th>
                  <th className="py-3 px-6 w-2/12">País</th>
                  <th className="py-3 px-6 w-3/12">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      Cargando proveedores...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : proveedores.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      No hay proveedores registrados en la base de datos.
                    </td>
                  </tr>
                ) : proveedoresFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      No se encontraron proveedores con &quot;{busqueda}&quot;.
                    </td>
                  </tr>
                ) : (
                  proveedoresFiltrados.map((p) => (
                    <ProveedorBloque
                      key={p.id}
                      {...p}
                      onModificar={(id) =>
                        router.push(`/MainAdmin/AdminResources/Suppliers/${id}`)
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
