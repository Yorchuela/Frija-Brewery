"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada } from "@/lib/api";
import UsuarioBloque, { ROLES, Usuario } from "./users_list";

const BASE = "/MainAdmin/AdminResources/Users";

// Estructura que devuelve GET /users
interface UsuarioAPI {
  user_id: number;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name?: string | null;
  email: string;
  role: string;
  status: string;
}

interface SeccionProps {
  titulo: string;
  plural: string;
  lista: Usuario[];
  filtrada: Usuario[];
  busqueda: string;
  soloActivos: boolean;
  cargando: boolean;
  onModificar: (id: number) => void;
}

/** Un panel con el mismo diseño que Marcas y Categorías. */
function Seccion({
  titulo,
  plural,
  lista,
  filtrada,
  busqueda,
  soloActivos,
  cargando,
  onModificar,
}: SeccionProps) {
  return (
    <section
      aria-label={titulo}
      className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden"
    >
      <div className="bg-[#39423b] px-6 py-3 border-b border-gray-700 flex items-center justify-between">
        <h2 className="text-sm font-medium text-gray-200">{titulo}</h2>
        {!cargando && (
          <span className="text-xs text-gray-400">
            {filtrada.length === lista.length
              ? `${lista.length} ${plural}`
              : `${filtrada.length} de ${lista.length}`}
          </span>
        )}
      </div>

      <div>
        {cargando ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            Cargando {plural}...
          </p>
        ) : lista.length === 0 ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            No hay {plural} registrados en la base de datos.
          </p>
        ) : filtrada.length === 0 ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            {busqueda
              ? `No se encontraron ${plural} con "${busqueda}"${soloActivos ? " entre los activos" : ""}.`
              : `No hay ${plural} activos.`}
          </p>
        ) : (
          filtrada.map((u) => (
            <UsuarioBloque key={u.id} {...u} onModificar={onModificar} />
          ))
        )}
      </div>
    </section>
  );
}

export default function TablaUsuarios() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  // ?activos=1 (enlace de "Personal Activo" en el inicio) abre con el filtro marcado.
  // RoleGuard solo dibuja esta página en el navegador, así que window existe aquí.
  const [soloActivos, setSoloActivos] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("activos") === "1"
  );
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Obtener usuarios desde el backend
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    apiGet<UsuarioAPI[]>("/users", token, controller.signal)
      .then((lista) => {
        setUsuarios(
          lista
            .map((u) => ({
              id: Number(u.user_id),
              nombre: [u.first_name, u.paternal_last_name, u.maternal_last_name]
                .filter(Boolean)
                .join(" "),
              email: u.email ?? "",
              rol: u.role,
              estado: u.status,
            }))
            .sort((a, b) => a.id - b.id)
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
          err instanceof Error ? err.message : "Ocurrió un error al cargar los usuarios."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  // Personal (todo rol que no sea cliente) y clientes
  const personal = useMemo(() => usuarios.filter((u) => u.rol !== "CUSTOMER"), [usuarios]);
  const clientes = useMemo(() => usuarios.filter((u) => u.rol === "CUSTOMER"), [usuarios]);

  /**
   * Un número (o "#3") busca el usuario con ese user_id; cualquier otro texto
   * busca en nombre, correo y rol en español.
   */
  const coincide = (u: Usuario) => {
    if (soloActivos && u.estado !== "ACTIVE") return false;

    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const numero = texto.replace(/^#/, "");
    if (/^\d+$/.test(numero)) return u.id === Number(numero);

    return [u.nombre, u.email, ROLES[u.rol] ?? u.rol].some((t) =>
      t.toLowerCase().includes(texto)
    );
  };

  const irAModificar = (id: number) => router.push(`${BASE}/${id}`);

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
            <p className="text-sm italic text-gray-400 mt-1">
              <Link href="/MainAdmin" className="hover:text-[#d9a441] transition-colors">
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

          {/* BUSCADOR, FILTRO Y BOTÓN */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, correo, rol o número"
              aria-label="Buscar usuario por nombre, correo, rol o número de usuario"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <label className="inline-flex items-center gap-2 text-sm text-gray-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={soloActivos}
                onChange={(e) => setSoloActivos(e.target.checked)}
                className="w-4 h-4 accent-[#d9a441] cursor-pointer"
              />
              Solo activos
            </label>

            <Link
              href={`${BASE}/New`}
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Usuario
            </Link>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-6 text-sm text-red-400">
            {error}
          </p>
        )}

        {/* DOS COLUMNAS: PERSONAL Y CLIENTES */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <Seccion
            titulo="Administradores y Vendedores"
            plural="usuarios"
            lista={personal}
            filtrada={personal.filter(coincide)}
            busqueda={busqueda.trim()}
            soloActivos={soloActivos}
            cargando={cargando}
            onModificar={irAModificar}
          />

          <Seccion
            titulo="Clientes"
            plural="clientes"
            lista={clientes}
            filtrada={clientes.filter(coincide)}
            busqueda={busqueda.trim()}
            soloActivos={soloActivos}
            cargando={cargando}
            onModificar={irAModificar}
          />
        </div>
      </main>
    </div>
  );
}
