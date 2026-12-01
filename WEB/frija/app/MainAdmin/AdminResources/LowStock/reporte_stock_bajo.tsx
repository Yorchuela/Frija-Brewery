"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  InventarioAPI,
  MarcaAPI,
  ProductoAPI,
  SesionExpirada,
  SucursalAPI,
  UMBRAL_STOCK_BAJO,
} from "@/lib/api";

// Una fila = un producto en una sucursal (el inventario se lleva por sucursal)
interface Fila {
  id: number;
  nombre: string;
  marca: string;
  categoria: string;
  presentacion: string;
  contenidoMl: number;
  estado: string;
  sucursalId: number;
  sucursal: string;
  minimo: number;
  existencias: number;
}

type Orden = "nombre" | "marca" | "categoria" | "sucursal" | "minimo" | "existencias";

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

const entero = new Intl.NumberFormat("es-MX");

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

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

export default function ReporteStockBajo() {
  const router = useRouter();

  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [sucursal, setSucursal] = useState("");
  const [umbral, setUmbral] = useState(String(UMBRAL_STOCK_BAJO));
  const [soloBajoMinimo, setSoloBajoMinimo] = useState(true);
  const [orden, setOrden] = useState<Orden>("existencias");
  const [asc, setAsc] = useState(true);

  // Inventario de todas las sucursales, con nombres de producto, marca, categoría y sucursal
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    Promise.all([
      apiGet<InventarioAPI[]>("/inventory", token, signal),
      apiGet<ProductoAPI[]>("/products", token, signal),
      apiGet<MarcaAPI[]>("/brands", token, signal),
      apiGet<CategoriaAPI[]>("/categories", token, signal),
      apiGet<SucursalAPI[]>("/branches", token, signal),
    ])
      .then(([inventario, productos, marcas, categorias, sucursales]) => {
        const producto = new Map(productos.map((p) => [p.product_id, p]));
        const nombreMarca = new Map(marcas.map((m) => [m.brand_id, m.name]));
        const nombreCategoria = new Map(categorias.map((c) => [c.category_id, c.name]));
        const nombreSucursal = new Map(sucursales.map((s) => [s.branch_id, s.name]));

        setFilas(
          inventario.map((i) => {
            const p = producto.get(i.product_id);
            return {
              id: i.inventory_id,
              nombre: p?.name ?? `Producto #${i.product_id}`,
              marca: p ? (nombreMarca.get(p.brand_id) ?? "—") : "—",
              categoria: p ? (nombreCategoria.get(p.category_id) ?? "—") : "—",
              presentacion: p?.presentation ?? "",
              contenidoMl: p?.content_ml ?? 0,
              estado: p?.status ?? "",
              sucursalId: i.branch_id,
              sucursal: nombreSucursal.get(i.branch_id) ?? `Sucursal #${i.branch_id}`,
              minimo: i.minimum_stock == null || String(i.minimum_stock).trim() === "" ? NaN : Number(i.minimum_stock),
              existencias: i.stock == null || String(i.stock).trim() === "" ? NaN : Number(i.stock),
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
        setError(err instanceof Error ? err.message : "No se pudo cargar el inventario.");
      });

    return () => controller.abort();
  }, [router]);

  // Límite válido: entero positivo; si el campo queda vacío o inválido, 100
  const limite = Number.isSafeInteger(Number(umbral)) && Number(umbral) > 0 ? Number(umbral) : UMBRAL_STOCK_BAJO;

  const sucursalesConInventario = useMemo(() => {
    const unicas = new Map((filas ?? []).map((f) => [f.sucursalId, f.sucursal]));
    return [...unicas].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [filas]);

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = busqueda.trim().toLowerCase();

    const filtradas = filas.filter((f) => {
      if (!Number.isSafeInteger(f.existencias) || f.existencias < 0) return false;
      if (!Number.isSafeInteger(f.minimo) || f.minimo < 0) return false;
      if (!soloBajoMinimo && f.existencias >= limite) return false;
      if (sucursal && String(f.sucursalId) !== sucursal) return false;
      if (soloBajoMinimo && (f.existencias === 0 || f.existencias > f.minimo)) return false;
      if (!q) return true;
      return [f.nombre, f.marca, f.categoria, f.sucursal].some((t) =>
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
  }, [filas, busqueda, sucursal, soloBajoMinimo, limite, orden, asc]);

  const bajoMinimo = visibles.filter((f) => f.existencias > 0 && f.existencias <= f.minimo).length;
  const sucursalesAfectadas = new Set(visibles.map((f) => f.sucursalId)).size;

  const cambiarOrden = (col: Orden) => {
    if (col === orden) {
      setAsc((prev) => !prev);
    } else {
      setOrden(col);
      // Texto y existencias ascendente por defecto (lo más urgente primero)
      setAsc(col !== "minimo");
    }
  };

  const hayFiltros =
    busqueda || sucursal || !soloBajoMinimo || umbral !== String(UMBRAL_STOCK_BAJO);
  const propsOrden = { orden, asc, onOrdenar: cambiarOrden };

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">Productos con Stock Bajo</h1>
        <p className="text-sm italic text-gray-500">Inventario</p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* RESUMEN */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { etiqueta: soloBajoMinimo ? "Registros con stock bajo" : `Con menos de ${entero.format(limite)}`, valor: entero.format(visibles.length) },
            { etiqueta: "Stock bajo sin agotados", valor: entero.format(bajoMinimo) },
            { etiqueta: "Sucursales afectadas", valor: entero.format(sucursalesAfectadas) },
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
              placeholder="Producto, marca, categoría o sucursal"
              className={`${estiloInput} w-full`}
            />
          </div>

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
              {sucursalesConInventario.map(([id, nombre]) => (
                <option key={id} value={id} className="bg-[#29312D] text-white">
                  {nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="umbral" className="block text-sm font-medium text-gray-200 mb-2">
              Menos de (unidades)
            </label>
            <input
              id="umbral"
              type="number"
              min={1}
              value={umbral}
               disabled={soloBajoMinimo}
              onChange={(e) => setUmbral(e.target.value)}
              className={`${estiloInput} w-36 [color-scheme:dark]`}
            />
          </div>
        </section>

        <section className="flex items-center justify-between -mt-4">
          <label className="inline-flex items-center gap-2.5 text-sm text-gray-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={soloBajoMinimo}
              onChange={(e) => setSoloBajoMinimo(e.target.checked)}
              className="w-4 h-4 accent-[#D9A441] cursor-pointer"
            />
            Solo stock bajo según el mínimo (sin agotados)
          </label>

          {hayFiltros && (
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setSucursal("");
                setSoloBajoMinimo(true);
                setUmbral(String(UMBRAL_STOCK_BAJO));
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
            <p className="p-8 text-sm text-gray-400">Cargando inventario...</p>
          ) : visibles.length === 0 ? (
            <p className="p-8 text-sm text-gray-400">
              {busqueda || sucursal || soloBajoMinimo
                ? "No hay productos con stock bajo que coincidan con los filtros."
                : `Ningún producto tiene menos de ${entero.format(limite)} unidades en una sucursal.`}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#3B443F] border-b border-white/10">
                  <tr>
                    <Encabezado col="nombre" {...propsOrden}>Producto</Encabezado>
                    <Encabezado col="marca" {...propsOrden}>Marca</Encabezado>
                    <Encabezado col="categoria" {...propsOrden}>Categoría</Encabezado>
                    <Encabezado col="sucursal" {...propsOrden}>Sucursal</Encabezado>
                    <Encabezado col="minimo" derecha {...propsOrden}>Mínimo</Encabezado>
                    <Encabezado col="existencias" derecha {...propsOrden}>Existencias</Encabezado>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {visibles.map((f) => {
                    const est = ESTADOS[f.estado];
                    const agotado = f.existencias === 0;
                    const critico = f.existencias > 0 && f.existencias <= f.minimo;

                    return (
                      <tr key={f.id} className="hover:bg-white/5 transition-colors">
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
                        <td className="px-5 py-3.5 text-gray-200">{f.categoria}</td>
                        <td className="px-5 py-3.5 text-gray-200">{f.sucursal}</td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-gray-200">
                          {entero.format(f.minimo)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <p
                            className={`font-medium tabular-nums ${agotado ? "text-red-400" : critico ? "text-yellow-300" : ""}`}
                          >
                            {entero.format(f.existencias)}
                            {(critico || agotado) && (
                              <span className={`ml-2 align-middle inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium ${agotado ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-yellow-500/15 text-yellow-300 border-yellow-500/30"}`}>
                                {agotado ? "Agotado" : "Stock bajo"}
                              </span>
                            )}
                          </p>
                          {/* Qué tanto falta para llegar al límite */}
                          <div
                            className="mt-1.5 ml-auto h-1.5 w-28 rounded-full bg-white/10 overflow-hidden"
                            aria-hidden
                          >
                            <div
                              className={`h-full rounded-full ${agotado ? "bg-red-400" : critico ? "bg-yellow-300" : "bg-[#D9A441]"}`}
                              style={{ width: `${Math.min((f.existencias / (soloBajoMinimo ? Math.max(f.minimo, 1) : limite)) * 100, 100)}%` }}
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
