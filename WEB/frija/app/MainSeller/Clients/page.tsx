"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ClienteBloque, { Cliente } from "./client_list";
import { clearSession, getToken } from "@/lib/auth";
import { apiGet, ClienteAPI, esCancelacion, SesionExpirada } from "@/lib/api";

const BASE = "/MainSeller/Clients";

export default function TablaClientes() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // GET /customers ya devuelve solo usuarios con rol CUSTOMER.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    apiGet<ClienteAPI[]>("/customers", token, controller.signal)
      .then((lista) => {
        setClientes(
          lista.map((c) => ({
            id: c.user_id,
            nombre: [c.first_name, c.paternal_last_name, c.maternal_last_name]
              .filter(Boolean)
              .join(" "),
            correo: c.email,
            telefono: c.phone ?? "",
            estado: c.status,
          }))
        );
      })
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setError(
          err instanceof Error ? err.message : "Ocurrió un error al cargar los clientes."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  // Filtrar por nombre, correo o teléfono
  const texto = busqueda.toLowerCase();
  const clientesFiltrados = clientes.filter(
    (c) =>
      c.nombre.toLowerCase().includes(texto) ||
      c.correo.toLowerCase().includes(texto) ||
      c.telefono.includes(texto)
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Clientes</h1>

            <p className="text-sm italic text-gray-400 mt-1">
              <Link href="/MainSeller" className="hover:text-[#d9a441] transition-colors">
                Punto de Venta
              </Link>{" "}
              &gt; Clientes
            </p>
          </div>

          {/* BUSCADOR Y BOTÓN */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, correo o teléfono"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href={`${BASE}/New`}
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Cliente
            </Link>
          </div>
        </div>


        {/* TABLA DE CLIENTES */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6 w-4/12">Nombre</th>
                  <th className="py-3 px-6 w-4/12">Correo</th>
                  <th className="py-3 px-6 w-2/12">Teléfono</th>
                  <th className="py-3 px-6 w-2/12">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      Cargando clientes...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : clientes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      No hay clientes registrados.
                    </td>
                  </tr>
                ) : clientesFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-gray-400">
                      No se encontraron clientes con &quot;{busqueda}&quot;.
                    </td>
                  </tr>
                ) : (
                  clientesFiltrados.map((c) => (
                    <ClienteBloque
                      key={c.id}
                      {...c}
                      onModificar={(id) => router.push(`${BASE}/${id}`)}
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
