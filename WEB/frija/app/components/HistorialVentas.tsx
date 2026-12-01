"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada } from "@/lib/api";
import { useToast } from "./ToastProvider";

// Campos de GET /sales (ver backend/php/docs/ventas.md)
interface PartidaAPI {
  product_name: string;
  quantity: number | string;
  unit_price: string;
}

interface VentaAPI {
  sale_id: number;
  sale_date: string; // ISO 8601 en UTC
  branch_id: number;
  branch_name: string;
  salesperson_name: string;
  customer_name: string | null;
  total: string;
  status: string;
  payment_methods?: string[];
  total_units?: number;
  items?: PartidaAPI[];
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  cancelled_by_name?: string | null;
}

interface Partida {
  producto: string;
  cantidad: number;
  precioUnitario: number;
}

interface Fila {
  id: number;
  fecha: Date;
  dia: string; // "YYYY-MM-DD" en hora local, para Desde/Hasta
  sucursalId: number;
  sucursal: string;
  vendedor: string;
  cliente: string;
  pago: string;
  estado: string;
  unidades: number;
  total: number;
  partidas: Partida[];
  motivo: string | null;
  canceladaEl: Date | null;
  canceladaPor: string | null;
}

type Orden = "id" | "fecha" | "sucursal" | "cliente" | "unidades" | "total";

const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  PAID: {
    etiqueta: "Pagada",
    clase: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  PENDING: {
    etiqueta: "Pendiente",
    clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
  },
  CANCELLED: {
    etiqueta: "Cancelada",
    clase: "bg-red-500/15 text-red-300 border-red-500/30",
  },
};

const METODOS: Record<string, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
};

// Mensajes de POST /sales/{id}/cancel traducidos.
const MENSAJES_CANCELAR: Record<string, string> = {
  "Sale is already cancelled": "La venta ya estaba cancelada.",
  "Only ADMIN can cancel sales": "Solo un administrador puede cancelar ventas.",
  "Sale not found": "La venta no existe.",
  "reason must be 255 chars max": "El motivo admite máximo 255 caracteres.",
  "The inventory server of this branch is read-only; the sale was not cancelled":
    "El inventario de la sucursal no está disponible; la venta no se canceló.",
  "Sales cancellation is not set up yet: run the migration 2026-12-01_sales_cancellation.sql":
    "Falta preparar la base para cancelar ventas: ejecuta la migración 2026-12-01_sales_cancellation.sql en la VM.",
};

const MOTIVO_MIN = 5;
const MOTIVO_MAX = 255;

const moneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const entero = new Intl.NumberFormat("es-MX");

const formatoFecha = (fecha: Date) =>
  fecha.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Día local "YYYY-MM-DD" de una fecha (las ventas se guardan en UTC). */
const diaLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const aFila = (v: VentaAPI): Fila => {
  const fecha = new Date(v.sale_date);
  const partidas = (v.items ?? []).map((p) => ({
    producto: p.product_name,
    cantidad: Number(p.quantity) || 0,
    precioUnitario: Number(p.unit_price) || 0,
  }));
  return {
    id: v.sale_id,
    fecha,
    dia: diaLocal(fecha),
    sucursalId: v.branch_id,
    sucursal: v.branch_name,
    vendedor: v.salesperson_name,
    cliente: v.customer_name ?? "Público general",
    pago: (v.payment_methods ?? []).map((m) => METODOS[m] ?? m).join(", ") || "—",
    estado: v.status,
    unidades: v.total_units ?? partidas.reduce((s, p) => s + p.cantidad, 0),
    total: Number(v.total) || 0,
    partidas,
    motivo: v.cancellation_reason ?? null,
    canceladaEl: v.cancelled_at ? new Date(v.cancelled_at) : null,
    canceladaPor: v.cancelled_by_name ?? null,
  };
};

/** Encabezado ordenable (fuera del render para no recrear el componente). */
function Encabezado({
  col,
  orden,
  asc,
  onOrdenar,
  derecha,
  children,
}: {
  col: Orden;
  orden: Orden;
  asc: boolean;
  onOrdenar: (col: Orden) => void;
  derecha?: boolean;
  children: React.ReactNode;
}) {
  return (
    <th className={`px-5 py-3 font-semibold ${derecha ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={() => onOrdenar(col)}
        className={`inline-flex items-center gap-1.5 uppercase tracking-widest text-xs cursor-pointer transition-colors ${
          orden === col ? "text-[#D9A441]" : "text-gray-300 hover:text-white"
        }`}
      >
        {children}
        <span className="text-[10px]">{orden === col ? (asc ? "▲" : "▼") : ""}</span>
      </button>
    </th>
  );
}

/** Formulario para cancelar una venta con su motivo (solo administrador). */
function CancelarVenta({
  ventaId,
  onCancelada,
}: {
  ventaId: number;
  onCancelada: (motivo: string) => void;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const limpio = motivo.trim();

  const confirmar = async () => {
    if (limpio.length < MOTIVO_MIN) {
      setError(`Escribe el motivo (mínimo ${MOTIVO_MIN} caracteres).`);
      return;
    }
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    setEnviando(true);
    setError("");
    try {
      const respuesta = await fetch(`${API_URL}/sales/${ventaId}/cancel`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({ reason: limpio }),
        signal: AbortSignal.timeout(15000),
      });

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        const mensaje: string | undefined = resultado.error;
        throw new Error(
          (mensaje && MENSAJES_CANCELAR[mensaje]) || mensaje || "No se pudo cancelar la venta."
        );
      }

      notify({
        type: "success",
        title: `Venta #${ventaId} cancelada`,
        message: "Las unidades regresaron al inventario de la sucursal.",
      });
      onCancelada(limpio);
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "TimeoutError"
          ? "El servidor no respondió a tiempo; la venta no se canceló."
          : err instanceof Error
            ? err.message
            : "No se pudo cancelar la venta."
      );
      setEnviando(false);
    }
  };

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mt-4 ml-6 px-4 py-2 text-xs font-semibold text-red-300 border border-red-500/40 rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer"
      >
        Cancelar venta
      </button>
    );
  }

  return (
    <div className="mt-4 ml-6 max-w-xl space-y-2">
      <label htmlFor={`motivo-${ventaId}`} className="block text-xs font-semibold text-red-300">
        Motivo de la cancelación *
      </label>
      <textarea
        id={`motivo-${ventaId}`}
        value={motivo}
        onChange={(e) => {
          setMotivo(e.target.value);
          if (error) setError("");
        }}
        maxLength={MOTIVO_MAX}
        rows={2}
        autoFocus
        placeholder="Ej. El cliente devolvió la mercancía"
        className={`${estiloInput} w-full resize-none`}
      />
      <p className="text-[11px] text-gray-500">
        Las unidades vendidas regresarán al inventario de la sucursal y los pagos quedarán
        cancelados. Esta acción no se puede deshacer. ({limpio.length}/{MOTIVO_MAX})
      </p>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={confirmar}
          disabled={enviando}
          className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
        >
          {enviando ? "Cancelando..." : "Confirmar cancelación"}
        </button>
        <button
          type="button"
          onClick={() => {
            setAbierto(false);
            setMotivo("");
            setError("");
          }}
          disabled={enviando}
          className="px-4 py-2 text-xs font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
        >
          No cancelar
        </button>
      </div>
    </div>
  );
}

interface Props {
  /** "vendedor": solo sus ventas. "admin": todas, con sucursal y opción de cancelar. */
  modo?: "vendedor" | "admin";
  /** Limitar a una sucursal (reporte por sucursal del administrador). */
  sucursalId?: number;
  /** Dentro de otra página (Reportes): sin barra superior ni márgenes de página. */
  incrustado?: boolean;
  /** Se llama tras cancelar una venta, para que la página recargue sus gráficas. */
  onCambio?: () => void;
}

export default function HistorialVentas({
  modo = "vendedor",
  sucursalId,
  incrustado = false,
  onCambio,
}: Props) {
  const router = useRouter();
  const esAdmin = modo === "admin";
  // La columna y el filtro de sucursal solo tienen sentido viendo todas
  const conSucursal = esAdmin && sucursalId === undefined;

  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [sucursal, setSucursal] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [orden, setOrden] = useState<Orden>("fecha");
  const [asc, setAsc] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);

  // Vendedor: la API devuelve solo sus ventas. Administrador: todas.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    apiGet<VentaAPI[]>("/sales", token, controller.signal)
      .then((lista) => setFilas(lista.map(aFila)))
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setError(err instanceof Error ? err.message : "No se pudieron cargar las ventas.");
      });

    return () => controller.abort();
  }, [router]);

  const sucursales = useMemo(() => {
    const unicas = new Map((filas ?? []).map((f) => [f.sucursalId, f.sucursal]));
    return [...unicas].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [filas]);

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = busqueda.trim().toLowerCase().replace(/^#/, "");

    const filtradas = filas.filter((f) => {
      if (sucursalId !== undefined && f.sucursalId !== sucursalId) return false;
      if (sucursal && String(f.sucursalId) !== sucursal) return false;
      if (estado && f.estado !== estado) return false;
      if (desde && f.dia < desde) return false;
      if (hasta && f.dia > hasta) return false;
      if (!q) return true;
      return (
        String(f.id) === q ||
        f.cliente.toLowerCase().includes(q) ||
        (esAdmin && f.vendedor.toLowerCase().includes(q)) ||
        f.partidas.some((p) => p.producto.toLowerCase().includes(q))
      );
    });

    return [...filtradas].sort((a, b) => {
      const va = orden === "fecha" ? a.fecha.getTime() : a[orden];
      const vb = orden === "fecha" ? b.fecha.getTime() : b[orden];
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "es");
      return asc ? cmp : -cmp;
    });
  }, [filas, busqueda, estado, sucursal, sucursalId, desde, hasta, orden, asc, esAdmin]);

  // Solo las ventas pagadas cuentan en los totales (igual que los reportes)
  const pagadas = visibles.filter((f) => f.estado === "PAID");
  const totalVendido = pagadas.reduce((s, f) => s + f.total, 0);
  const totalUnidades = pagadas.reduce((s, f) => s + f.unidades, 0);

  const cambiarOrden = (col: Orden) => {
    if (col === orden) {
      setAsc((prev) => !prev);
    } else {
      setOrden(col);
      setAsc(col === "cliente" || col === "sucursal");
    }
  };

  // Tras cancelar: actualizar la fila sin recargar toda la lista
  const marcarCancelada = (id: number, motivo: string) => {
    setFilas((prev) =>
      (prev ?? []).map((f) =>
        f.id === id
          ? { ...f, estado: "CANCELLED", motivo, canceladaEl: new Date(), canceladaPor: "Tú" }
          : f
      )
    );
    onCambio?.();
  };

  const hayFiltros = desde || hasta || busqueda || estado || sucursal;
  const propsOrden = { orden, asc, onOrdenar: cambiarOrden };
  const columnas = conSucursal ? 8 : 7;

  const contenido = (
    <div className="space-y-8">
      {/* RESUMEN */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { etiqueta: "Total vendido", valor: moneda.format(totalVendido) },
          { etiqueta: "Unidades vendidas", valor: entero.format(totalUnidades) },
          { etiqueta: "Ventas pagadas", valor: `${pagadas.length} de ${visibles.length}` },
        ].map((t) => (
          <div
            key={t.etiqueta}
            className="bg-[#29312D] border border-white/10 rounded-2xl px-6 py-5"
          >
            <p className="text-xs font-semibold text-[#D9A441] uppercase tracking-widest">
              {t.etiqueta}
            </p>
            <p className="text-2xl font-semibold mt-2">{filas ? t.valor : "—"}</p>
          </div>
        ))}
      </section>

      {/* FILTROS */}
      <section className="flex flex-col lg:flex-row lg:items-end gap-4">
        <div className="flex-1">
          <label htmlFor="busqueda" className="block text-sm font-medium text-gray-200 mb-2">
            Buscar
          </label>
          <input
            id="busqueda"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={esAdmin ? "Folio, cliente, vendedor o producto" : "Folio, cliente o producto"}
            className={`${estiloInput} w-full`}
          />
        </div>

        {conSucursal && (
          <div>
            <label htmlFor="sucursal" className="block text-sm font-medium text-gray-200 mb-2">
              Sucursal
            </label>
            <select
              id="sucursal"
              value={sucursal}
              onChange={(e) => setSucursal(e.target.value)}
              className={`${estiloInput} cursor-pointer`}
            >
              <option value="" className="bg-[#29312D] text-white">
                Todas
              </option>
              {sucursales.map(([id, nombre]) => (
                <option key={id} value={id} className="bg-[#29312D] text-white">
                  {nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="estado" className="block text-sm font-medium text-gray-200 mb-2">
            Estado
          </label>
          <select
            id="estado"
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className={`${estiloInput} cursor-pointer`}
          >
            <option value="" className="bg-[#29312D] text-white">
              Todos
            </option>
            {Object.entries(ESTADOS).map(([valor, { etiqueta }]) => (
              <option key={valor} value={valor} className="bg-[#29312D] text-white">
                {etiqueta}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="desde" className="block text-sm font-medium text-gray-200 mb-2">
            Desde
          </label>
          <input
            id="desde"
            type="date"
            value={desde}
            max={hasta || undefined}
            onChange={(e) => setDesde(e.target.value)}
            className={`${estiloInput} [color-scheme:dark]`}
          />
        </div>

        <div>
          <label htmlFor="hasta" className="block text-sm font-medium text-gray-200 mb-2">
            Hasta
          </label>
          <input
            id="hasta"
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => setHasta(e.target.value)}
            className={`${estiloInput} [color-scheme:dark]`}
          />
        </div>

        {hayFiltros && (
          <button
            type="button"
            onClick={() => {
              setBusqueda("");
              setEstado("");
              setSucursal("");
              setDesde("");
              setHasta("");
            }}
            className="px-5 py-2.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
          >
            Limpiar
          </button>
        )}
      </section>

      {/* TABLA */}
      <section className="bg-[#29312D] border border-white/10 rounded-2xl overflow-hidden">
        {error ? (
          <p role="alert" className="p-8 text-sm text-red-400">
            {error}
          </p>
        ) : !filas ? (
          <p className="p-8 text-sm text-gray-400">Cargando ventas...</p>
        ) : visibles.length === 0 ? (
          <p className="p-8 text-sm text-gray-400">
            {hayFiltros
              ? "No hay ventas que coincidan con los filtros."
              : "Todavía no hay ventas registradas."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#3B443F] border-b border-white/10">
                <tr>
                  <Encabezado col="id" {...propsOrden}>Folio</Encabezado>
                  <Encabezado col="fecha" {...propsOrden}>Fecha</Encabezado>
                  {conSucursal && (
                    <Encabezado col="sucursal" {...propsOrden}>Sucursal</Encabezado>
                  )}
                  <Encabezado col="cliente" {...propsOrden}>Cliente</Encabezado>
                  <th className="px-5 py-3 text-left uppercase tracking-widest text-xs font-semibold text-gray-300">
                    Pago
                  </th>
                  <th className="px-5 py-3 text-left uppercase tracking-widest text-xs font-semibold text-gray-300">
                    Estado
                  </th>
                  <Encabezado col="unidades" derecha {...propsOrden}>Unidades</Encabezado>
                  <Encabezado col="total" derecha {...propsOrden}>Total</Encabezado>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/10">
                {visibles.map((f) => {
                  const est = ESTADOS[f.estado] ?? {
                    etiqueta: f.estado,
                    clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
                  };
                  const expandida = abierta === f.id;
                  const cancelada = f.estado === "CANCELLED";

                  return (
                    <Fragment key={f.id}>
                      <tr
                        onClick={() => setAbierta(expandida ? null : f.id)}
                        className={`cursor-pointer transition-colors hover:bg-white/5 ${
                          expandida ? "bg-white/5" : ""
                        } ${cancelada ? "text-gray-400" : ""}`}
                      >
                        <td className="px-5 py-3.5 font-medium tabular-nums">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={`text-[10px] text-gray-400 transition-transform ${
                                expandida ? "rotate-90" : ""
                              }`}
                            >
                              ▶
                            </span>
                            #{f.id}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-gray-200 whitespace-nowrap">
                          {formatoFecha(f.fecha)}
                        </td>
                        {conSucursal && <td className="px-5 py-3.5 text-gray-200">{f.sucursal}</td>}
                        <td className="px-5 py-3.5">{f.cliente}</td>
                        <td className="px-5 py-3.5 text-gray-200">{f.pago}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-medium ${est.clase}`}
                          >
                            {est.etiqueta}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums">
                          {entero.format(f.unidades)}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-medium tabular-nums ${
                            cancelada ? "line-through" : ""
                          }`}
                        >
                          {moneda.format(f.total)}
                        </td>
                      </tr>

                      {expandida && (
                        <tr className="bg-[#232A26]">
                          <td colSpan={columnas} className="px-5 py-4">
                            {esAdmin && (
                              <p className="mb-3 pl-6 text-xs text-gray-400">
                                Vendedor: <span className="text-gray-200">{f.vendedor}</span>
                                {!conSucursal && <> · Sucursal: <span className="text-gray-200">{f.sucursal}</span></>}
                              </p>
                            )}

                            {f.partidas.length > 0 && (
                              <>
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-gray-400 uppercase tracking-widest">
                                      <th className="text-left font-semibold pb-2 pl-6">Producto</th>
                                      <th className="text-right font-semibold pb-2">Cantidad</th>
                                      <th className="text-right font-semibold pb-2">Precio unit.</th>
                                      <th className="text-right font-semibold pb-2">Subtotal</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-white/5">
                                    {f.partidas.map((p, idx) => (
                                      <tr key={idx}>
                                        <td className="py-2 pl-6 text-gray-200">{p.producto}</td>
                                        <td className="py-2 text-right tabular-nums">
                                          {entero.format(p.cantidad)}
                                        </td>
                                        <td className="py-2 text-right tabular-nums">
                                          {moneda.format(p.precioUnitario)}
                                        </td>
                                        <td className="py-2 text-right tabular-nums">
                                          {moneda.format(p.cantidad * p.precioUnitario)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                                <p className="mt-2 pl-6 text-[11px] italic text-gray-500">
                                  Precios sin IVA; el total de la venta incluye IVA (16%).
                                </p>
                              </>
                            )}

                            {/* Motivo de una venta cancelada */}
                            {cancelada && f.motivo && (
                              <div className="mt-4 ml-6 max-w-xl rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
                                <p className="text-xs font-semibold text-red-300">
                                  Motivo de la cancelación
                                </p>
                                <p className="mt-1 text-sm text-gray-100">{f.motivo}</p>
                                {(f.canceladaPor || f.canceladaEl) && (
                                  <p className="mt-1 text-[11px] text-gray-400">
                                    {f.canceladaPor && <>Por {f.canceladaPor}</>}
                                    {f.canceladaEl && <> · {formatoFecha(f.canceladaEl)}</>}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Cancelar (solo administrador, ventas no canceladas) */}
                            {esAdmin && !cancelada && (
                              <CancelarVenta
                                key={f.id}
                                ventaId={f.id}
                                onCancelada={(motivo) => marcarCancelada(f.id, motivo)}
                              />
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );

  if (incrustado) return contenido;

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">Historial de Ventas</h1>
        <Link
          href={esAdmin ? "/MainAdmin" : "/MainSeller"}
          className="text-sm italic text-gray-500 hover:text-[#b9862b] transition-colors"
        >
          {esAdmin ? "Inicio" : "Punto de Venta"}
        </Link>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full">{contenido}</main>
    </div>
  );
}
