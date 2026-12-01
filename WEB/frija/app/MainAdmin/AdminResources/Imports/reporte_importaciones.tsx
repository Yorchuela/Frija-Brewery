"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada } from "@/lib/api";

// ⚠️ Ajusta esta ruta y los tipos al endpoint real de tu API.
// Se espera una fila por importación (pedido a un proveedor) con sus partidas.
const ENDPOINT_IMPORTS = "/imports";

interface PartidaAPI {
  product_name: string;
  quantity: number | string;
  unit_cost: number | string;
}

interface ImportacionAPI {
  import_id: number;
  import_date: string;
  supplier_name: string;
  country?: string | null;
  status: string;
  total_cost?: number | string | null;
  items?: PartidaAPI[];
}

interface Partida {
  producto: string;
  cantidad: number;
  costoUnitario: number;
}

interface Fila {
  id: number;
  fecha: string;
  proveedor: string;
  pais: string;
  estado: string;
  unidades: number;
  costo: number;
  partidas: Partida[];
}

type Orden = "id" | "fecha" | "proveedor" | "pais" | "unidades" | "costo";

const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  PENDING: {
    etiqueta: "Pendiente",
    clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
  },
  IN_TRANSIT: {
    etiqueta: "En tránsito",
    clase: "bg-[#D9A441]/15 text-[#D9A441] border-[#D9A441]/30",
  },
  RECEIVED: {
    etiqueta: "Recibida",
    clase: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  CANCELLED: {
    etiqueta: "Cancelada",
    clase: "bg-red-500/15 text-red-300 border-red-500/30",
  },
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const entero = new Intl.NumberFormat("es-MX");

const formatoFecha = (iso: string) => {
  // "2026-10-15" es una fecha sin hora: new Date() la tomaría como medianoche
  // UTC y en México se vería el día anterior. Se arma en hora local.
  const [anio, mes, dia] = iso.split("-").map(Number);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(anio, mes - 1, dia)
    : new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

export default function ReporteImportaciones() {
  const router = useRouter();

  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [orden, setOrden] = useState<Orden>("fecha");
  const [asc, setAsc] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);

  // Cargar importaciones (se recarga al cambiar el rango de fechas).
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (desde) params.set("from", desde);
    if (hasta) params.set("to", hasta);
    const query = params.toString();

    setFilas(null);
    setError("");
    setAbierta(null);

    apiGet<ImportacionAPI[]>(
      `${ENDPOINT_IMPORTS}${query ? `?${query}` : ""}`,
      token,
      controller.signal
    )
      .then((lista) => {
        setFilas(
          lista.map((i) => {
            const partidas = (i.items ?? []).map((p) => ({
              producto: p.product_name,
              cantidad: Number(p.quantity) || 0,
              costoUnitario: Number(p.unit_cost) || 0,
            }));
            const costoPartidas = partidas.reduce(
              (s, p) => s + p.cantidad * p.costoUnitario,
              0
            );

            return {
              id: i.import_id,
              fecha: i.import_date,
              proveedor: i.supplier_name,
              pais: i.country ?? "—",
              estado: i.status,
              unidades: partidas.reduce((s, p) => s + p.cantidad, 0),
              costo:
                i.total_cost != null ? Number(i.total_cost) || 0 : costoPartidas,
              partidas,
            };
          })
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
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las importaciones."
        );
      });

    return () => controller.abort();
  }, [desde, hasta, router]);

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = busqueda.trim().toLowerCase();

    const filtradas = filas.filter((f) => {
      if (estado && f.estado !== estado) return false;
      if (!q) return true;
      return (
        String(f.id).includes(q) ||
        String(f.proveedor ?? "").toLowerCase().includes(q) ||
        String(f.pais ?? "").toLowerCase().includes(q) ||
        (f.partidas ?? []).some((p) => String(p.producto ?? "").toLowerCase().includes(q))
      );
    });

    return [...filtradas].sort((a, b) => {
      const va = a[orden];
      const vb = b[orden];
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "es");
      return asc ? cmp : -cmp;
    });
  }, [filas, busqueda, estado, orden, asc]);

  // Las canceladas no cuentan en los totales.
  const efectivas = visibles.filter((f) => f.estado !== "CANCELLED");
  const totalCosto = efectivas.reduce((s, f) => s + f.costo, 0);
  const totalUnidades = efectivas.reduce((s, f) => s + f.unidades, 0);
  const enTransito = visibles.filter((f) => f.estado === "IN_TRANSIT").length;

  const cambiarOrden = (col: Orden) => {
    if (col === orden) {
      setAsc((prev) => !prev);
    } else {
      setOrden(col);
      setAsc(col === "proveedor" || col === "pais");
    }
  };

  const Encabezado = ({
    col,
    children,
    derecha,
  }: {
    col: Orden;
    children: React.ReactNode;
    derecha?: boolean;
  }) => (
    <th
      className={`px-5 py-3 font-semibold ${derecha ? "text-right" : "text-left"}`}
    >
      <button
        type="button"
        onClick={() => cambiarOrden(col)}
        className={`inline-flex items-center gap-1.5 uppercase tracking-widest text-xs cursor-pointer transition-colors ${
          orden === col ? "text-[#D9A441]" : "text-gray-300 hover:text-white"
        }`}
      >
        {children}
        <span className="text-[10px]">
          {orden === col ? (asc ? "▲" : "▼") : ""}
        </span>
      </button>
    </th>
  );

  const hayFiltros = desde || hasta || busqueda || estado;

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">Importaciones</h1>
        <p className="text-sm italic text-gray-500">Reportes</p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* RESUMEN */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { etiqueta: "Costo total", valor: moneda.format(totalCosto) },
            {
              etiqueta: "Unidades importadas",
              valor: entero.format(totalUnidades),
            },
            {
              etiqueta: "En tránsito",
              valor: `${enTransito} de ${visibles.length}`,
            },
          ].map((t) => (
            <div
              key={t.etiqueta}
              className="bg-[#29312D] border border-white/10 rounded-2xl px-6 py-5"
            >
              <p className="text-xs font-semibold text-[#D9A441] uppercase tracking-widest">
                {t.etiqueta}
              </p>
              <p className="text-2xl font-semibold mt-2">
                {filas ? t.valor : "—"}
              </p>
            </div>
          ))}
        </section>

        {/* FILTROS */}
        <section className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1">
            <label
              htmlFor="busqueda"
              className="block text-sm font-medium text-gray-200 mb-2"
            >
              Buscar
            </label>
            <input
              id="busqueda"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Folio, proveedor, país o producto"
              className={`${estiloInput} w-full`}
            />
          </div>

          <div>
            <label
              htmlFor="estado"
              className="block text-sm font-medium text-gray-200 mb-2"
            >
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
                <option
                  key={valor}
                  value={valor}
                  className="bg-[#29312D] text-white"
                >
                  {etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="desde"
              className="block text-sm font-medium text-gray-200 mb-2"
            >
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
            <label
              htmlFor="hasta"
              className="block text-sm font-medium text-gray-200 mb-2"
            >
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
            <p className="p-8 text-sm text-gray-400">
              Cargando importaciones...
            </p>
          ) : visibles.length === 0 ? (
            <p className="p-8 text-sm text-gray-400">
              {hayFiltros
                ? "No hay importaciones que coincidan con los filtros."
                : "Todavía no hay importaciones registradas."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#3B443F] border-b border-white/10">
                  <tr>
                    <Encabezado col="id">Folio</Encabezado>
                    <Encabezado col="fecha">Fecha</Encabezado>
                    <Encabezado col="proveedor">Proveedor</Encabezado>
                    <Encabezado col="pais">País</Encabezado>
                    <th className="px-5 py-3 text-left uppercase tracking-widest text-xs font-semibold text-gray-300">
                      Estado
                    </th>
                    <Encabezado col="unidades" derecha>
                      Unidades
                    </Encabezado>
                    <Encabezado col="costo" derecha>
                      Costo
                    </Encabezado>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {visibles.map((f) => {
                    const est = ESTADOS[f.estado] ?? {
                      etiqueta: f.estado,
                      clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
                    };
                    const expandida = abierta === f.id;
                    const puedeAbrir = f.partidas.length > 0;

                    return (
                      <Fragment key={f.id}>
                        <tr
                          onClick={() =>
                            puedeAbrir && setAbierta(expandida ? null : f.id)
                          }
                          className={`transition-colors ${
                            puedeAbrir ? "cursor-pointer hover:bg-white/5" : ""
                          } ${expandida ? "bg-white/5" : ""}`}
                        >
                          <td className="px-5 py-3.5 font-medium tabular-nums">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`text-[10px] text-gray-400 transition-transform ${
                                  expandida ? "rotate-90" : ""
                                } ${puedeAbrir ? "" : "invisible"}`}
                              >
                                ▶
                              </span>
                              #{f.id}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-gray-200 whitespace-nowrap">
                            {formatoFecha(f.fecha)}
                          </td>
                          <td className="px-5 py-3.5">{f.proveedor}</td>
                          <td className="px-5 py-3.5 text-gray-200">{f.pais}</td>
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
                          <td className="px-5 py-3.5 text-right font-medium tabular-nums">
                            {moneda.format(f.costo)}
                          </td>
                        </tr>

                        {expandida && (
                          <tr className="bg-[#232A26]">
                            <td colSpan={7} className="px-5 py-4">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="text-gray-400 uppercase tracking-widest">
                                    <th className="text-left font-semibold pb-2 pl-6">
                                      Producto
                                    </th>
                                    <th className="text-right font-semibold pb-2">
                                      Cantidad
                                    </th>
                                    <th className="text-right font-semibold pb-2">
                                      Costo unit.
                                    </th>
                                    <th className="text-right font-semibold pb-2">
                                      Subtotal
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                  {f.partidas.map((p, idx) => (
                                    <tr key={idx}>
                                      <td className="py-2 pl-6 text-gray-200">
                                        {p.producto}
                                      </td>
                                      <td className="py-2 text-right tabular-nums">
                                        {entero.format(p.cantidad)}
                                      </td>
                                      <td className="py-2 text-right tabular-nums">
                                        {moneda.format(p.costoUnitario)}
                                      </td>
                                      <td className="py-2 text-right tabular-nums">
                                        {moneda.format(p.cantidad * p.costoUnitario)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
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
      </main>
    </div>
  );
}
