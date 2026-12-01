"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  SesionExpirada,
} from "@/lib/api";

const ENDPOINT_VENTAS = "/reports/products-sales";

// Campos de ProductSchema (+ el id que devuelve la API).
interface ProductoLista {
  product_id: number;
  name: string;
  brand_id: number;
  category_id: number;
  presentation: string;
  content_ml: number;
  alcohol_content: number | string;
  sale_price: number | string;
  status: string;
}

interface VentaAPI {
  product_id: number;
  units_sold: number | string;
  // Si no viene, se calcula como unidades × precio de venta actual.
  revenue?: number | string | null;
}

interface Fila {
  id: number;
  nombre: string;
  marca: string;
  categoria: string;
  presentacion: string;
  contenidoMl: number;
  precio: number;
  estado: string;
  unidades: number;
  ingresos: number;
}

type Orden =
  | "nombre"
  | "marca"
  | "categoria"
  | "precio"
  | "unidades"
  | "ingresos";

// Mismos estados que ProductSchema::STATUSES.
const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  ACTIVE: {
    etiqueta: "Activo",
    clase: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  INACTIVE: {
    etiqueta: "Inactivo",
    clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
  },
  DISCONTINUED: {
    etiqueta: "Descontinuado",
    clase: "bg-red-500/15 text-red-300 border-red-500/30",
  },
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const entero = new Intl.NumberFormat("es-MX");

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

export default function ReporteVentasProductos() {
  const router = useRouter();

  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [soloConVentas, setSoloConVentas] = useState(false);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [orden, setOrden] = useState<Orden>("ingresos");
  const [asc, setAsc] = useState(false);

  // Cargar productos, marcas, categorías y ventas
  // (se recarga al cambiar el rango de fechas).
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const params = new URLSearchParams();
    if (desde) params.set("from", desde);
    if (hasta) params.set("to", hasta);
    const query = params.toString();

    setFilas(null);
    setError("");

    Promise.all([
      apiGet<ProductoLista[]>("/products", token, signal),
      apiGet<MarcaAPI[]>("/brands", token, signal),
      apiGet<CategoriaAPI[]>("/categories", token, signal),
      apiGet<VentaAPI[]>(
        `${ENDPOINT_VENTAS}${query ? `?${query}` : ""}`,
        token,
        signal
      ),
    ])
      .then(([productos, marcas, categorias, ventas]) => {
        const nombreMarca = new Map(marcas.map((m) => [m.brand_id, m.name]));
        const nombreCategoria = new Map(
          categorias.map((c) => [c.category_id, c.name])
        );
        const ventaPorProducto = new Map(ventas.map((v) => [v.product_id, v]));

        setFilas(
          productos.map((p) => {
            const venta = ventaPorProducto.get(p.product_id);
            const precio = Number(p.sale_price) || 0;
            const unidades = venta ? Number(venta.units_sold) || 0 : 0;
            const ingresos =
              venta?.revenue != null
                ? Number(venta.revenue) || 0
                : unidades * precio;

            return {
              id: p.product_id,
              nombre: p.name,
              marca: nombreMarca.get(p.brand_id) ?? "—",
              categoria: nombreCategoria.get(p.category_id) ?? "—",
              presentacion: p.presentation,
              contenidoMl: p.content_ml,
              precio,
              estado: p.status,
              unidades,
              ingresos,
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
            : "No se pudieron cargar las ventas."
        );
      });

    return () => controller.abort();
  }, [desde, hasta, router]);

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = busqueda.trim().toLowerCase();

    const filtradas = filas.filter((f) => {
      if (estado && f.estado !== estado) return false;
      if (soloConVentas && f.unidades === 0) return false;
      if (!q) return true;
      return [f.nombre, f.marca, f.categoria].some((t) =>
        t.toLowerCase().includes(q)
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
  }, [filas, busqueda, estado, soloConVentas, orden, asc]);

  const totalUnidades = visibles.reduce((s, f) => s + f.unidades, 0);
  const totalIngresos = visibles.reduce((s, f) => s + f.ingresos, 0);
  const maxIngresos = Math.max(...visibles.map((f) => f.ingresos), 0);
  const conVentas = visibles.filter((f) => f.unidades > 0).length;

  const cambiarOrden = (col: Orden) => {
    if (col === orden) {
      setAsc((prev) => !prev);
    } else {
      setOrden(col);
      // Texto ascendente por defecto, números descendente.
      setAsc(col === "nombre" || col === "marca" || col === "categoria");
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

  const hayFiltros = desde || hasta || busqueda || estado || soloConVentas;

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">
          Ventas por Producto
        </h1>
        <p className="text-sm italic text-gray-500">Reportes</p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* RESUMEN */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { etiqueta: "Ingresos totales", valor: moneda.format(totalIngresos) },
            { etiqueta: "Unidades vendidas", valor: entero.format(totalUnidades) },
            {
              etiqueta: "Productos con ventas",
              valor: `${conVentas} de ${visibles.length}`,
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
              placeholder="Producto, marca o categoría"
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
        </section>

        <section className="flex items-center justify-between -mt-4">
          <label className="inline-flex items-center gap-2.5 text-sm text-gray-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={soloConVentas}
              onChange={(e) => setSoloConVentas(e.target.checked)}
              className="w-4 h-4 accent-[#D9A441] cursor-pointer"
            />
            Ocultar productos sin ventas
          </label>

          {hayFiltros && (
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setEstado("");
                setSoloConVentas(false);
                setDesde("");
                setHasta("");
              }}
              className="px-5 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
            >
              Limpiar filtros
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
                ? "No hay productos que coincidan con los filtros."
                : "Todavía no hay productos registrados."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#3B443F] border-b border-white/10">
                  <tr>
                    <Encabezado col="nombre">Producto</Encabezado>
                    <Encabezado col="marca">Marca</Encabezado>
                    <Encabezado col="categoria">Categoría</Encabezado>
                    <Encabezado col="precio" derecha>
                      Precio
                    </Encabezado>
                    <Encabezado col="unidades" derecha>
                      Unidades
                    </Encabezado>
                    <Encabezado col="ingresos" derecha>
                      Ingresos
                    </Encabezado>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {visibles.map((f) => {
                    const est = ESTADOS[f.estado];

                    return (
                      <tr
                        key={f.id}
                        className="hover:bg-white/5 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-medium">
                            {f.nombre}
                            {est && f.estado !== "ACTIVE" && (
                              <span
                                className={`ml-2 align-middle inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium ${est.clase}`}
                              >
                                {est.etiqueta}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {f.presentacion} · {entero.format(f.contenidoMl)} ml
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-gray-200">{f.marca}</td>
                        <td className="px-5 py-3.5 text-gray-200">
                          {f.categoria}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-gray-200">
                          {moneda.format(f.precio)}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right tabular-nums ${
                            f.unidades === 0 ? "text-gray-500" : ""
                          }`}
                        >
                          {entero.format(f.unidades)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <p
                            className={`font-medium tabular-nums ${
                              f.ingresos === 0 ? "text-gray-500" : ""
                            }`}
                          >
                            {moneda.format(f.ingresos)}
                          </p>
                          <div
                            className="mt-1.5 ml-auto h-1.5 w-28 rounded-full bg-white/10 overflow-hidden"
                            aria-hidden
                          >
                            <div
                              className="h-full rounded-full bg-[#D9A441]"
                              style={{
                                width: `${
                                  maxIngresos > 0
                                    ? (f.ingresos / maxIngresos) * 100
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </td>
                      </tr>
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
