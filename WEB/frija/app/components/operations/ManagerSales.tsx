"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FrijaSkeleton from "../FrijaSkeleton";
import { clearSession, decodeToken, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada, SucursalAPI } from "@/lib/api";

// Campos de GET /sales que usa esta pantalla (ver backend/php/docs/ventas.md).
// Para el gerente, la API ya devuelve solo las ventas de SU sucursal.
interface VentaAPI {
  sale_id: number;
  sale_date: string; // ISO 8601 en UTC
  salesperson_name: string;
  customer_name: string | null;
  total: string;
  status: string; // PAID, PENDING o CANCELLED
  payment_methods?: string[];
  items?: { product_name: string; quantity: number; unit_price: string }[];
  cancellation_reason?: string | null;
}

const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  PAID: { etiqueta: "Completada", clase: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  PENDING: { etiqueta: "Pendiente", clase: "bg-yellow-500/15 text-yellow-200 border-yellow-500/30" },
  CANCELLED: { etiqueta: "Cancelada", clase: "bg-red-500/15 text-red-300 border-red-500/30" },
};

const PAGOS: Record<string, string> = { CASH: "Efectivo", CARD: "Tarjeta", TRANSFER: "Transferencia" };

const moneda = (valor: number | string) =>
  Number(valor).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

const fechaHora = (d: Date) =>
  d.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** "YYYY-MM-DD" en hora local, para comparar con los campos Desde/Hasta. */
const diaLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Mensajes de la API traducidos para el gerente.
const MENSAJES: Record<string, string> = {
  "Your account has no branch assigned": "No tienes una sucursal asignada. Pide al administrador que te asigne una.",
  "Only SALES, MANAGER and ADMIN users can view sales": "Tu rol no puede consultar ventas.",
};

export default function ManagerSales() {
  const router = useRouter();

  const [ventas, setVentas] = useState<VentaAPI[]>([]);
  const [sucursal, setSucursal] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [actualizar, setActualizar] = useState(0);
  const [abierta, setAbierta] = useState<number | null>(null);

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
        // Las ventas ya vienen filtradas por la sucursal del gerente (la API
        // la toma de su usuario); el nombre de la sucursal es para el título.
        const [lista, usuario] = await Promise.all([
          apiGet<VentaAPI[]>("/sales", token, signal),
          apiGet<{ branch_id: number | null }>(`/users/${usuarioId}`, token, signal),
        ]);
        setVentas(lista);

        if (usuario.branch_id) {
          const s = await apiGet<SucursalAPI>(`/branches/${usuario.branch_id}`, token, signal);
          setSucursal(s.city || s.name);
        }
      } catch (err) {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        const mensaje = err instanceof Error ? err.message : "";
        setError(MENSAJES[mensaje] ?? (mensaje || "No se pudieron cargar las ventas."));
      } finally {
        if (!signal.aborted) setCargando(false);
      }
    }

    void cargar(token, sesion.sub);
    return () => controller.abort();
  }, [router, actualizar]);

  // Filtros (en el navegador: la sucursal ya la filtró la API)
  const texto = busqueda.trim().toLowerCase().replace(/^#/, "");
  const filtradas = ventas.filter((v) => {
    const fecha = new Date(v.sale_date);
    const dia = diaLocal(fecha);
    return (
      (!texto ||
        String(v.sale_id) === texto ||
        v.salesperson_name.toLowerCase().includes(texto) ||
        (v.customer_name ?? "público general").toLowerCase().includes(texto)) &&
      (!estado || v.status === estado) &&
      (!desde || dia >= desde) &&
      (!hasta || dia <= hasta)
    );
  });

  const pagadas = filtradas.filter((v) => v.status === "PAID");
  const totalPagado = pagadas.reduce((s, v) => s + Number(v.total), 0);

  const campo =
    "rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ventas</h1>
          <p className="mt-2 text-gray-400">
            Consulta y seguimiento de la sucursal
            {sucursal && <span className="font-medium text-[#d9a441]"> {sucursal}</span>}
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
          aria-label="Buscar ventas"
          placeholder="Folio, vendedor o cliente..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <select className={campo} aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([valor, { etiqueta }]) => (
            <option key={valor} value={valor}>
              {etiqueta}
            </option>
          ))}
        </select>

        <label className="text-sm text-gray-400">
          <span className="mb-2 block">Desde</span>
          <input className={campo} type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
        </label>

        <label className="text-sm text-gray-400">
          <span className="mb-2 block">Hasta</span>
          <input className={campo} type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
        </label>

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
        <FrijaSkeleton tipo="tabla" mensaje="Consultando las ventas de la sucursal..." />
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <>
          {/* RESUMEN DE LO FILTRADO */}
          <p className="text-sm text-gray-400">
            {filtradas.length} {filtradas.length === 1 ? "venta" : "ventas"} · Vendido (completadas):{" "}
            <span className="font-semibold text-[#f7b538] tabular-nums">{moneda(totalPagado)}</span>
            <span className="text-xs italic"> (con IVA)</span>
          </p>

          <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#2a302b]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#39423b] text-xs font-medium text-gray-300">
                <tr>
                  {["Folio", "Fecha", "Vendedor", "Cliente", "Total", "Estado"].map((c) => (
                    <th key={c} className={`whitespace-nowrap py-3 px-6 ${c === "Total" ? "text-right" : ""}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-gray-400">
                      {ventas.length === 0
                        ? "Todavía no hay ventas registradas en tu sucursal."
                        : "Ninguna venta coincide con los filtros."}
                    </td>
                  </tr>
                ) : (
                  filtradas.map((v) => {
                    const est = ESTADOS[v.status] ?? { etiqueta: v.status, clase: "border-gray-600 text-gray-300" };
                    const expandida = abierta === v.sale_id;
                    return (
                      <Fragment key={v.sale_id}>
                        <tr
                          onClick={() => setAbierta(expandida ? null : v.sale_id)}
                          aria-expanded={expandida}
                          className="border-t border-gray-800/80 hover:bg-[#323933] cursor-pointer"
                        >
                          <td className="py-3 px-6 font-semibold whitespace-nowrap">
                            <span className="mr-2 text-xs text-gray-500">{expandida ? "▾" : "▸"}</span>#{v.sale_id}
                          </td>
                          <td className="py-3 px-6 whitespace-nowrap text-gray-300">{fechaHora(new Date(v.sale_date))}</td>
                          <td className="py-3 px-6 text-gray-200">{v.salesperson_name}</td>
                          <td className="py-3 px-6 text-gray-300">{v.customer_name ?? "Público general"}</td>
                          <td className="py-3 px-6 text-right tabular-nums text-gray-100">{moneda(v.total)}</td>
                          <td className="py-3 px-6">
                            <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-medium ${est.clase}`}>
                              {est.etiqueta}
                            </span>
                          </td>
                        </tr>

                        {/* DETALLE: productos y pagos */}
                        {expandida && (
                          <tr className="bg-[#232925]">
                            <td colSpan={6} className="px-10 py-4 text-sm text-gray-300">
                              {v.items && v.items.length > 0 && (
                                <ul className="space-y-1">
                                  {v.items.map((it, i) => (
                                    <li key={i}>
                                      {it.quantity} × {it.product_name}{" "}
                                      <span className="text-gray-500">({moneda(it.unit_price)} c/u)</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {v.payment_methods && v.payment_methods.length > 0 && (
                                <p className="mt-2 text-gray-400">
                                  Pago: {v.payment_methods.map((m) => PAGOS[m] ?? m).join(" + ")}
                                </p>
                              )}
                              {v.status === "CANCELLED" && v.cancellation_reason && (
                                <p className="mt-2 text-red-300">Motivo de cancelación: {v.cancellation_reason}</p>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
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
