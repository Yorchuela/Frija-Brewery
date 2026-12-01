"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  SesionExpirada,
} from "@/lib/api";
import ReporteProductoBloque, {
  ReporteProducto,
} from "./list";

const ENDPOINT_VENTAS = "/reports/products-sales";

// Mismos reportes que aparecen en Administración de Recursos.
const NAVEGACION = [
  { etiqueta: "Ventas", href: "/MainAdmin/AdminResources/Reports/OverallSales" },
  { etiqueta: "Productos", href: "/MainAdmin/AdminResources/ProductsReports" },
  { etiqueta: "Importaciones", href: "/MainAdmin/AdminResources/Imports" },
];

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

type Orden =
  | "nombre"
  | "marca"
  | "categoria"
  | "precio"
  | "unidades"
  | "ingresos";

// Mismos estados que ProductSchema::STATUSES.
const ESTADOS: { valor: string; etiqueta: string }[] = [
  { valor: "ACTIVE", etiqueta: "Activo" },
  { valor: "INACTIVE", etiqueta: "Inactivo" },
  { valor: "DISCONTINUED", etiqueta: "Descontinuado" },
];

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const entero = new Intl.NumberFormat("es-MX");

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloEncabezado = "px-6 py-3 font-semibold";

interface EncabezadoProps {
  col: Orden;
  orden: Orden;
  asc: boolean;
  onOrdenar: (col: Orden) => void;
  derecha?: boolean;
  children: React.ReactNode;
}

function Encabezado({
  col,
  orden,
  asc,
  onOrdenar,
  derecha,
  children,
}: EncabezadoProps) {
  return (
    <th className={`${estiloEncabezado} ${derecha ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={() => onOrdenar(col)}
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
}

export default function ReporteVentasProductos() {
  const router = useRouter();
  const pathname = usePathname();

  const [filas, setFilas] = useState<ReporteProducto[] | null>(null);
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

  const hayFiltros = desde || hasta || busqueda || estado || soloConVentas;

  const tarjetas = [
    { etiqueta: "Ingresos totales", valor: moneda.format(totalIngresos) },
    { etiqueta: "Unidades vendidas", valor: entero.format(totalUnidades) },
    {
      etiqueta: "Productos con ventas",
      valor: `${conVentas} de ${visibles.length}`,
    },
  ];

  const propsEncabezado = { orden, asc, onOrdenar: cambiarOrden };

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* TÍTULO, RUTA Y NAVEGACIÓN */}
        <header>
          <h1 className="text-3xl font-bold tracking-tight">
            Ventas por Producto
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
            &gt; Reportes
          </p>

          <nav className="mt-5 flex gap-6 border-b border-white/10">
            {NAVEGACION.map((enlace) => {
              const activo = pathname === enlace.href;
              return (
                <Link
                  key={enlace.href}
                  href={enlace.href}
                  aria-current={activo ? "page" : undefined}
                  className={`pb-3 -mb-px text-sm font-medium border-b-2 transition-colors ${
                    activo
                      ? "border-[#D9A441] text-[#D9A441]"
                      : "border-transparent text-gray-300 hover:text-white"
                  }`}
                >
                  {enlace.etiqueta}
                </Link>
              );
            })}
          </nav>
        </header>

        {/* RESUMEN (compacto) */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {tarjetas.map((t) => (
            <div
              key={t.etiqueta}
              className="bg-[#2a302b] border border-gray-800 rounded-xl px-4 py-3"
            >
              <p className="text-[10px] font-semibold text-[#D9A441] uppercase tracking-widest">
                {t.etiqueta}
              </p>
              <p className="text-lg font-semibold mt-1 tabular-nums">
                {filas ? t.valor : "—"}
              </p>
            </div>
          ))}
        </section>

        {/* FILTROS */}
        <section className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-end gap-4">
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
                {ESTADOS.map((s) => (
                  <option
                    key={s.valor}
                    value={s.valor}
                    className="bg-[#29312D] text-white"
                  >
                    {s.etiqueta}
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
          </div>

          <div className="flex items-center justify-between">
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
          </div>
        </section>

        {/* LISTA */}
        <section className="bg-[#2a302b] border border-gray-800 rounded-xl overflow-hidden">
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
                    <Encabezado col="nombre" {...propsEncabezado}>
                      Producto
                    </Encabezado>
                    <Encabezado col="marca" {...propsEncabezado}>
                      Marca
                    </Encabezado>
                    <Encabezado col="categoria" {...propsEncabezado}>
                      Categoría
                    </Encabezado>
                    <th
                      className={`${estiloEncabezado} text-left uppercase tracking-widest text-xs text-gray-300`}
                    >
                      Presentación
                    </th>
                    <Encabezado col="precio" derecha {...propsEncabezado}>
                      Precio
                    </Encabezado>
                    <Encabezado col="unidades" derecha {...propsEncabezado}>
                      Unidades
                    </Encabezado>
                    <Encabezado col="ingresos" derecha {...propsEncabezado}>
                      Ingresos
                    </Encabezado>
                  </tr>
                </thead>

                <tbody>
                  {visibles.map((f) => (
                    <ReporteProductoBloque
                      key={f.id}
                      {...f}
                      maxIngresos={maxIngresos}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
