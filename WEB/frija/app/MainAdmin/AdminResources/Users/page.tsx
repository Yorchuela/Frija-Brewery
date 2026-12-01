
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import UsuarioBloque, { Usuario } from "./users_list";

// Dirección de tu API PHP
const API_URL = process.env.NEXT_PUBLIC_API_URL;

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

export default function TablaUsuarios() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Obtener usuarios desde el backend
  useEffect(() => {
    const cargarUsuarios = async () => {
      try {
        setCargando(true);
        setError("");

        if (!API_URL) {
          throw new Error(
            "No se ha configurado NEXT_PUBLIC_API_URL."
          );
        }

        // IMPORTANTE:
        // Cambia "token" por la clave que realmente utiliza
        // tu sistema de autenticación para guardar el JWT.
        const token = sessionStorage.getItem("token");

        if (!token) {
          throw new Error(
            "No se encontró el token de sesión. Inicia sesión nuevamente."
          );
        }

        const respuesta = await fetch(`${API_URL}/users`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        });

        const resultado: RespuestaAPI = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            resultado.error || "No se pudieron obtener los usuarios."
          );
        }

        if (!Array.isArray(resultado.data)) {
          throw new Error(
            "La respuesta de la API no contiene una lista de usuarios válida."
          );
        }

        // Adaptar los datos del backend al formato del frontend
        const usuariosAdaptados: Usuario[] = resultado.data.map(
          (user) => ({
            id: user.user_id,
            nombre: [
              user.first_name,
              user.paternal_last_name,
              user.maternal_last_name,
            ]
              .filter(Boolean)
              .join(" "),
            rol: user.role,
            activo: user.status === "ACTIVE",
          })
        );

        setUsuarios(usuariosAdaptados);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los usuarios."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarUsuarios();
  }, []);

  // Filtrar usuarios por nombre o rol
  const usuariosFiltrados = usuarios.filter(
    (usuario) =>
      (usuario.nombre ?? "")
        .toLowerCase()
        .includes(busqueda.toLowerCase()) ||
      (usuario.rol ?? "")
        .toLowerCase()
        .includes(busqueda.toLowerCase())
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">

        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Usuarios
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
              &gt; Usuarios
            </p>
          </div>

          {/* BUSCADOR Y BOTÓN */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar usuario"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href="/MainAdmin/AdminResources/Users/New"
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Usuario
            </Link>
          </div>
        </div>

        {/* TABLA DE USUARIOS */}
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
                      Cargando usuarios...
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

                /* SIN USUARIOS */
                ) : usuarios.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No hay usuarios registrados en la base de datos.
                    </td>
                  </tr>

                /* SIN COINCIDENCIAS */
                ) : usuariosFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 px-6 text-center text-sm text-gray-400"
                    >
                      No se encontraron usuarios con &ldquo;{busqueda}&rdquo;.
                    </td>
                  </tr>

                /* MOSTRAR USUARIOS */
                ) : (
                  usuariosFiltrados.map((user) => (
                    <UsuarioBloque
                      key={user.id}
                      id={user.id}
                      nombre={user.nombre}
                      rol={user.rol}
                      activo={user.activo}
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
