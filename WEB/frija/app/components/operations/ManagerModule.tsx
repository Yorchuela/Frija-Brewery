"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FrijaSkeleton from "../FrijaSkeleton";
import { clearSession, decodeToken, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada, SucursalAPI } from "@/lib/api";

// Personal, Clientes y Envíos del panel del gerente (solo lectura).
// Ventas tiene su propio componente: ManagerSales.
type Modulo = "staff" | "clients" | "shipments";

type Registro = Record<string, unknown>;

interface Columna {
  titulo: string;
  valor: (r: Registro) => string;
}

interface Config {
  titulo: string;
  subtitulo: string;
  /** La API ya filtra por la sucursal del gerente cuando aplica. */
  endpoint: string;
  porSucursal: boolean;
  columnas: Columna[];
  estados: Record<string, string>; // valor de la API → etiqueta
  /** Fecha para los filtros Desde/Hasta ("YYYY-MM-DD..."), si el módulo la tiene. */
  fecha?: (r: Registro) => string | null;
  vacio: string;
}

const texto = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

const nombre = (r: Registro) =>
  [r.first_name, r.paternal_last_name, r.maternal_last_name].filter(Boolean).join(" ");

const ESTADOS_USUARIO = { ACTIVE: "Activo", SUSPENDED: "Suspendido", BLOCKED: "Bloqueado" };

const ROLES: Record<string, string> = {
  MANAGER: "Gerente",
  SALES: "Vendedor",
  INVENTORY: "Inventario",
};

/** "2026-11-02 13:00:00" → "02 nov 2026, 01:00 p.m." (la base guarda hora local). */
const fechaHora = (v: unknown) => {
  if (!v) return "—";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString("es-MX", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const CONFIG: Record<Modulo, Config> = {
  staff: {
    titulo: "Personal",
    subtitulo: "Equipo de la sucursal",
    endpoint: "/users",
    porSucursal: true,
    columnas: [
      { titulo: "ID", valor: (r) => texto(r.user_id) },
      { titulo: "Nombre", valor: nombre },
      { titulo: "Correo", valor: (r) => texto(r.email) },
      { titulo: "Teléfono", valor: (r) => texto(r.phone) },
      { titulo: "Rol", valor: (r) => ROLES[String(r.role)] ?? texto(r.role) },
    ],
    estados: ESTADOS_USUARIO,
    vacio: "No hay personal asignado a tu sucursal.",
  },
  clients: {
    titulo: "Clientes",
    subtitulo: "Clientes registrados",
    endpoint: "/customers",
    porSucursal: false,
    columnas: [
      { titulo: "ID", valor: (r) => texto(r.user_id) },
      { titulo: "Nombre", valor: nombre },
      { titulo: "Correo", valor: (r) => texto(r.email) },
      { titulo: "Teléfono", valor: (r) => texto(r.phone) },
    ],
    estados: ESTADOS_USUARIO,
    vacio: "No hay clientes registrados.",
  },
  shipments: {
    titulo: "Envíos",
    subtitulo: "Envíos que salen de la sucursal",
    endpoint: "/shipments",
    porSucursal: true,
    columnas: [
      { titulo: "Folio", valor: (r) => `#${texto(r.shipment_id)}` },
      { titulo: "Cliente", valor: (r) => texto(r.customer_name) },
      { titulo: "Destino", valor: (r) => texto(r.delivery_address) },
      { titulo: "Fecha de envío", valor: (r) => fechaHora(r.shipment_date) },
      { titulo: "Entrega", valor: (r) => fechaHora(r.delivery_date) },
    ],
    estados: {
      PENDING: "Pendiente",
      PREPARING: "En preparación",
      SHIPPED: "En tránsito",
      DELIVERED: "Entregado",
      CANCELLED: "Cancelado",
    },
    fecha: (r) => (r.shipment_date ? String(r.shipment_date) : null),
    vacio: "Tu sucursal no tiene envíos registrados.",
  },
};

const COLOR_ESTADO: Record<string, string> = {
  ACTIVE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  DELIVERED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  SHIPPED: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  PENDING: "bg-yellow-500/15 text-yellow-200 border-yellow-500/30",
  PREPARING: "bg-yellow-500/15 text-yellow-200 border-yellow-500/30",
  SUSPENDED: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  BLOCKED: "bg-red-500/15 text-red-300 border-red-500/30",
  CANCELLED: "bg-red-500/15 text-red-300 border-red-500/30",
};

// Mensajes de la API traducidos para el gerente.
const MENSAJES: Record<string, string> = {
  "Your account has no branch assigned": "No tienes una sucursal asignada. Pide al administrador que te asigne una.",
};

export default function ManagerModule({ modulo }: { modulo: Modulo }) {
  const config = CONFIG[modulo];
  const router = useRouter();

  const [registros, setRegistros] = useState<Registro[]>([]);
  const [sucursal, setSucursal] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [actualizar, setActualizar] = useState(0);

  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  useEffect(() => {
    const token = getToken();
    const sesion = token ? decodeToken(token) : null;
    if (!token || !sesion) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    async function cargar(token: string, usuarioId: number) {
      setCargando(true);
      setError("");
      try {
        const lista = await apiGet<Registro[]>(config.endpoint, token, signal);
        setRegistros(lista);

        // Nombre de la sucursal para el subtítulo
        if (config.porSucursal) {
          const usuario = await apiGet<{ branch_id: number | null }>(`/users/${usuarioId}`, token, signal);
          if (usuario.branch_id) {
            const s = await apiGet<SucursalAPI>(`/branches/${usuario.branch_id}`, token, signal);
            setSucursal(s.city || s.name);
          }
        }
      } catch (err) {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        const mensaje = err instanceof Error ? err.message : "";
        setError(MENSAJES[mensaje] ?? (mensaje || `No se pudo cargar ${config.titulo.toLowerCase()}.`));
      } finally {
        if (!signal.aborted) setCargando(false);
      }
    }

    void cargar(token, sesion.sub);
    return () => controller.abort();
  }, [router, actualizar, config]);

  // Filtros en el navegador (la sucursal ya la filtró la API)
  const buscado = busqueda.trim().toLowerCase().replace(/^#/, "");
  const filtrados = registros.filter((r) => {
    const fila = config.columnas.map((c) => c.valor(r)).join(" ").toLowerCase();
    const dia = config.fecha?.(r)?.slice(0, 10) ?? null;
    return (
      (!buscado || fila.includes(buscado)) &&
      (!estado || r.status === estado) &&
      (!desde || (dia !== null && dia >= desde)) &&
      (!hasta || (dia !== null && dia <= hasta))
    );
  });

  const campo =
    "rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";
  const columnas = [...config.columnas.map((c) => c.titulo), "Estado"];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{config.titulo}</h1>
          <p className="mt-2 text-gray-400">
            {config.subtitulo}
            {config.porSucursal && sucursal && <span className="font-medium text-[#d9a441]"> · {sucursal}</span>}
          </p>
        </div>

        <button
          type="button"
          disabled={cargando}
          onClick={() => setActualizar((n) => n + 1)}
          className="rounded-md border border-gray-700 bg-[#39423b] px-4 py-2 text-sm disabled:opacity-40 cursor-pointer"
        >
          Actualizar
        </button>
      </div>

      {/* FILTROS */}
      <div className="flex flex-wrap items-end gap-3">
        <input
          className={campo}
          aria-label="Buscar registros"
          placeholder="Buscar registros..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <select className={campo} aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(config.estados).map(([valor, etiqueta]) => (
            <option key={valor} value={valor}>
              {etiqueta}
            </option>
          ))}
        </select>

        {config.fecha && (
          <>
            <label className="text-sm text-gray-400">
              <span className="mb-2 block">Desde</span>
              <input className={campo} type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
            </label>

            <label className="text-sm text-gray-400">
              <span className="mb-2 block">Hasta</span>
              <input className={campo} type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
            </label>
          </>
        )}

        <button
          type="button"
          className="rounded-xl border border-gray-800 px-5 py-3 hover:bg-[#434d45] cursor-pointer"
          onClick={() => {
            setBusqueda("");
            setEstado("");
            setDesde("");
            setHasta("");
          }}
        >
          Limpiar filtros
        </button>
      </div>

      {cargando ? (
        <FrijaSkeleton tipo="tabla" mensaje={`Consultando ${config.titulo.toLowerCase()}...`} />
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <>
          <p className="text-sm text-gray-400">
            {filtrados.length} de {registros.length} {registros.length === 1 ? "registro" : "registros"}
          </p>

          <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#2a302b]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#39423b] text-xs font-medium text-gray-300">
                <tr>
                  {columnas.map((c) => (
                    <th key={c} className="whitespace-nowrap py-3 px-6">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={columnas.length} className="p-12 text-center text-gray-400">
                      {registros.length === 0 ? config.vacio : "Ningún registro coincide con los filtros."}
                    </td>
                  </tr>
                ) : (
                  filtrados.map((r, i) => {
                    const status = String(r.status ?? "");
                    return (
                      <tr key={i} className="border-t border-gray-800/80 hover:bg-[#323933]">
                        {config.columnas.map((c) => (
                          <td key={c.titulo} className="py-3 px-6 text-gray-200">
                            {c.valor(r)}
                          </td>
                        ))}
                        <td className="py-3 px-6">
                          <span
                            className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${
                              COLOR_ESTADO[status] ?? "border-gray-600 text-gray-300"
                            }`}
                          >
                            {config.estados[status] ?? status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
