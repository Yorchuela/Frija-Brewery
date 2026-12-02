"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  esCancelacion,
  InventarioAPI,
  ProductoAPI,
  SesionExpirada,
  SucursalAPI,
} from "@/lib/api";

// Estado del inventario: una fila por producto en cada sucursal
// (inventory_distributed). Un mismo producto cuenta una vez por sucursal.

type Estado = "DISPONIBLE" | "BAJO" | "AGOTADO" | "SIN_DATOS";

interface Fila {
  id: number;
  sucursal: string;
  producto: string;
  presentacion: string;
  existencias: number;
  minimo: number;
  estado: Estado;
}

type Orden = "sucursal" | "producto" | "existencias" | "minimo";

const ESTADOS: Record<Estado, { etiqueta: string; clase: string }> = {
  DISPONIBLE: {
    etiqueta: "Disponible",
    clase: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  BAJO: {
    etiqueta: "Stock bajo",
    clase: "bg-[#D9A441]/15 text-[#D9A441] border-[#D9A441]/30",
  },
  AGOTADO: {
    etiqueta: "Agotado",
    clase: "bg-red-500/15 text-red-300 border-red-500/30",
  },
  SIN_DATOS: {
    etiqueta: "Sin datos",
    clase: "bg-gray-400/15 text-gray-200 border-gray-400/30",
  },
};

const entero = new Intl.NumberFormat("es-MX");

/** Misma regla que la gráfica del inicio y el módulo de Inventario. */
function calcularEstado(stock: number, minimo: number): Estado {
  if (!Number.isFinite(stock) || stock < 0) return "SIN_DATOS";
  if (stock === 0) return "AGOTADO";
  if (!Number.isFinite(minimo) || minimo < 0) return "SIN_DATOS";
  if (stock <= minimo) return "BAJO";
  return "DISPONIBLE";
}

const estiloInput =
  "bg-[#414944] text-white text-sm px-4 py-2.5 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

interface EncabezadoProps {
  col: Orden;
  orden: Orden;
  asc: boolean;
  onOrdenar: (col: Orden) => void;
  children: React.ReactNode;
  derecha?: boolean;
}

/** Encabezado de columna que ordena la tabla al hacer clic. */
function Encabezado({ col, orden, asc, onOrdenar, children, derecha }: EncabezadoProps) {
  return (
    <th
      className={`px-5 py-3 font-semibold ${derecha ? "text-right" : "text-left"}`}
    >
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

export default function ReporteEstadoInventario() {
  const router = useRouter();

  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState("");
  const [actualizar, setActualizar] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [sucursal, setSucursal] = useState("");
  const [estado, setEstado] = useState("");
  const [orden, setOrden] = useState<Orden>("sucursal");
  const [asc, setAsc] = useState(true);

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
      apiGet<SucursalAPI[]>("/branches", token, signal),
    ])
      .then(([inventario, productos, sucursales]) => {
        const producto = new Map(productos.map((p) => [p.product_id, p]));
        const nombreSucursal = new Map(
          sucursales.map((s) => [s.branch_id, s.city || s.name])
        );

        setFilas(
          inventario.map((i) => {
            const existencias = Number(i.stock);
            const minimo = Number(i.minimum_stock);
            const p = producto.get(i.product_id);

            return {
              id: i.inventory_id,
              sucursal:
                nombreSucursal.get(i.branch_id) ?? `Sucursal #${i.branch_id}`,
              producto: p?.name ?? `Producto #${i.product_id}`,
              presentacion: p?.presentation ?? "",
              existencias,
              minimo,
              estado: calcularEstado(existencias, minimo),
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
            : "No se pudo cargar el estado del inventario."
        );
      });

    return () => controller.abort();
  }, [router, actualizar]);

  const sucursales = useMemo(
    () =>
      [...new Set((filas ?? []).map((f) => f.sucursal))].sort((a, b) =>
        a.localeCompare(b, "es")
      ),
    [filas]
  );

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = busqueda.trim().toLowerCase();

    const filtradas = filas.filter((f) => {
      if (sucursal && f.sucursal !== sucursal) return false;
      if (estado && f.estado !== estado) return false;
      if (!q) return true;
      return (
        f.producto.toLowerCase().includes(q) ||
        f.sucursal.toLowerCase().includes(q) ||
        f.presentacion.toLowerCase().includes(q)
      );
    });

    return [...filtradas].sort((a, b) => {
      const va = a[orden];
      const vb = b[orden];
      let cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "es");
      // Dentro de la misma sucursal, los productos van en orden alfabético
      if (cmp === 0) cmp = a.producto.localeCompare(b.producto, "es");
      return asc ? cmp : -cmp;
    });
  }, [filas, busqueda, sucursal, estado, orden, asc]);

  const totalUnidades = visibles.reduce(
    (s, f) => s + (Number.isFinite(f.existencias) ? f.existencias : 0),
    0
  );
  const requierenAtencion = visibles.filter(
    (f) => f.estado === "AGOTADO" || f.estado === "BAJO"
  ).length;

  const cambiarOrden = (col: Orden) => {
    if (col === orden) {
      setAsc((prev) => !prev);
    } else {
      setOrden(col);
      setAsc(col === "sucursal" || col === "producto");
    }
  };


  const hayFiltros = busqueda || sucursal || estado;

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">
          Estado del inventario
        </h1>
        <p className="text-sm italic text-gray-500">Reportes</p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* RESUMEN */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              etiqueta: "Registros de inventario",
              valor: entero.format(visibles.length),
              nota: "Un registro por producto en cada sucursal",
            },
            {
              etiqueta: "Unidades en existencia",
              valor: entero.format(totalUnidades),
              nota: "Suma de las existencias mostradas",
            },
            {
              etiqueta: "Requieren atención",
              valor: `${requierenAtencion} de ${visibles.length}`,
              nota: "Agotados o con stock bajo",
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
              <p className="text-xs text-gray-400 mt-1">{t.nota}</p>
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
              placeholder="Producto, presentación o sucursal"
              className={`${estiloInput} w-full`}
            />
          </div>

          <div>
            <label
              htmlFor="sucursal"
              className="block text-sm font-medium text-gray-200 mb-2"
            >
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
              {sucursales.map((s) => (
                <option key={s} value={s} className="bg-[#29312D] text-white">
                  {s}
                </option>
              ))}
            </select>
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

          {hayFiltros && (
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setSucursal("");
                setEstado("");
              }}
              className="px-5 py-2.5 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
            >
              Limpiar
            </button>
          )}

          <button
            type="button"
            disabled={!filas && !error}
            onClick={() => {
              setFilas(null);
              setError("");
              setActualizar((n) => n + 1);
            }}
            className="px-5 py-2.5 text-sm font-medium text-gray-200 border border-white/10 hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-40"
          >
            Actualizar
          </button>
        </section>

        {/* TABLA */}
        <section className="bg-[#29312D] border border-white/10 rounded-2xl overflow-hidden">
          {error ? (
            <p role="alert" className="p-8 text-sm text-red-400">
              {error}
            </p>
          ) : !filas ? (
            <p className="p-8 text-sm text-gray-400">
              Cargando estado del inventario...
            </p>
          ) : visibles.length === 0 ? (
            <p className="p-8 text-sm text-gray-400">
              {hayFiltros
                ? "No hay registros que coincidan con los filtros."
                : "Todavía no hay registros de inventario."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#3B443F] border-b border-white/10">
                  <tr>
                    <Encabezado orden={orden} asc={asc} onOrdenar={cambiarOrden} col="sucursal">Sucursal</Encabezado>
                    <Encabezado orden={orden} asc={asc} onOrdenar={cambiarOrden} col="producto">Producto</Encabezado>
                    <Encabezado orden={orden} asc={asc} onOrdenar={cambiarOrden} col="existencias" derecha>
                      Existencias
                    </Encabezado>
                    <Encabezado orden={orden} asc={asc} onOrdenar={cambiarOrden} col="minimo" derecha>
                      Mínimo
                    </Encabezado>
                    <th className="px-5 py-3 text-left uppercase tracking-widest text-xs font-semibold text-gray-300">
                      Estado
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {visibles.map((f) => {
                    const est = ESTADOS[f.estado];
                    return (
                      <tr key={f.id} className="transition-colors hover:bg-white/5">
                        <td className="px-5 py-3.5 text-gray-200">{f.sucursal}</td>
                        <td className="px-5 py-3.5">
                          <span className="font-medium">{f.producto}</span>
                          {f.presentacion && (
                            <span className="block text-xs text-gray-400">
                              {f.presentacion}
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-medium tabular-nums ${
                            f.estado === "AGOTADO" ? "text-red-300" : ""
                          }`}
                        >
                          {Number.isFinite(f.existencias)
                            ? entero.format(f.existencias)
                            : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-gray-200">
                          {Number.isFinite(f.minimo) ? entero.format(f.minimo) : "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-medium ${est.clase}`}
                          >
                            {est.etiqueta}
                          </span>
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
