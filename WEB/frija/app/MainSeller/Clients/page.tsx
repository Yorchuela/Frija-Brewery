"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import UsuarioBloque, { Usuario } from "./client_list";

// Valor del enum `role` en la base que corresponde a un cliente.
const ROL_CLIENTE = "CUSTOMER";

// Estructura que devuelve el backend PHP
interface UsuarioAPI {
  user_id: number | string;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name?: string | null;
  email: string;
  role: string;
  status: string;
}

// Estructura de la respuesta HTTP
interface RespuestaAPI {
  status?: string;
  data?: UsuarioAPI[];
  error?: string;
}

export default function TablaClientes() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Obtener los usuarios desde el backend y quedarse solo con los clientes
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    const cargarClientes = async () => {
      try {
        setCargando(true);
        setError("");

        if (!API_URL) {
          throw new Error("No se ha configurado NEXT_PUBLIC_API_URL.");
        }

        const respuesta = await fetch(`${API_URL}/users`, {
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

        const resultado: RespuestaAPI = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok) {
          throw new Error(
            resultado.error || "No se pudieron obtener los clientes."
          );
        }

        if (!Array.isArray(resultado.data)) {
          throw new Error(
            "La respuesta de la API no contiene una lista de usuarios válida."
          );
        }

        // Solo clientes, adaptados al formato del frontend
        const clientesAdaptados: Usuario[] = resultado.data
          .filter((user) => user.role === ROL_CLIENTE)
          .map((user) => ({
            id: user.user_id,
            nombre: [
              user.first_name,
              user.paternal_last_name,
              user.maternal_last_name,
            ]
              .filter(Boolean)
              .join(" "),
            rol: "Cliente",
            activo: user.status === "ACTIVE",
          }));

        setClientes(clientesAdaptados);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los clientes."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarClientes();

    return () => controller.abort();
  }, [router]);

  // Filtrar clientes por nombre
  const clientesFiltrados = clientes.filter((cliente) =>
    (cliente.nombre ?? "").toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">

        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Clientes
            </h1>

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
              &gt; Clientes
            </p>
          </div>

          {/* BUSCADOR Y BOTÓN */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar cliente"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href="/MainAdmin/AdminResources/Users/New"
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
                  <th className="py-3 px-6 w-5/12">
                    Nombre
                  </th>

                  <th className="py-3 px-6 w-4/12">
                    Rol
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
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      Cargando clientes...
                    </td>
                  </tr>

                /* ERROR */
                ) : error ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-red-400"
                    >
                      {error}
                    </td>
                  </tr>

                /* SIN CLIENTES */
                ) : clientes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No hay clientes registrados.
                    </td>
                  </tr>

                /* SIN COINCIDENCIAS */
                ) : clientesFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No se encontraron clientes con &ldquo;{busqueda}&rdquo;.
                    </td>
                  </tr>

                /* MOSTRAR CLIENTES */
                ) : (
                  clientesFiltrados.map((cliente) => (
                    <UsuarioBloque
                      key={cliente.id}
                      id={cliente.id}
                      nombre={cliente.nombre}
                      rol={cliente.rol}
                      activo={cliente.activo}
                      onModificar={(id) => {
                        router.push(`/MainAdmin/AdminResources/Users/${id}`);
                      }}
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
