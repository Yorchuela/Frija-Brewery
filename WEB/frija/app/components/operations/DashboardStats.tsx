"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGet, SesionExpirada } from "@/lib/api";
import { getToken, decodeToken, clearSession } from "@/lib/auth";
import type {
  ProductoAPI,
  InventarioAPI,
  SucursalAPI
} from "@/lib/api";

export default function DashboardStats() {
  const router = useRouter();

  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [inventario, setInventario] = useState<InventarioAPI[]>([]);
  const [sucursal, setSucursal] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [actualizar, setActualizar] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function cargar() {
      setCargando(true);
      setError("");

      try {
        const token = getToken();
        const sesion = token ? decodeToken(token) : null;

        if (!token || !sesion) {
          router.replace("/");
          return;
        }

        const usuario = await apiGet<{ branch_id: number | null }>(
          `/users/${sesion.sub}`, token, controller.signal
        );

        const id = Number(usuario.branch_id);

        if (!Number.isSafeInteger(id) || id <= 0) {
          throw new Error("No tienes una sucursal asignada.");
        }

        const [p, i, s] = await Promise.all([
          apiGet<ProductoAPI[]>(
            "/products", token, controller.signal
          ),
          apiGet<InventarioAPI[]>(
            `/inventory/branch/${id}`, token, controller.signal
          ),
          apiGet<SucursalAPI>(
            `/branches/${id}`, token, controller.signal
          )
        ]);

        if (!controller.signal.aborted) {
          setProductos(p);
          setInventario(
            i.filter(x => Number(x.branch_id) === id)
          );
          setSucursal(s.name);
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el servidor."
        );
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargar();

    return () => controller.abort();
  }, [router, actualizar]);

  const activos = productos.filter(
    p => p.status === "ACTIVE"
  ).length;

  const unidades = inventario.reduce(
    (total, p) => total + Number(p.stock), 0
  );

  const bajos = inventario.filter(
    p => Number(p.stock) <= Number(p.minimum_stock)
  ).length;

  const agotados = inventario.filter(
    p => Number(p.stock) === 0
  ).length;

  const precios = new Map(
    productos.map(p => [
      Number(p.product_id),
      Number(p.sale_price)
    ])
  );

  const valorCompleto = inventario.every(p =>
    precios.has(Number(p.product_id)) &&
    Number.isFinite(precios.get(Number(p.product_id)))
  );

  const valor = inventario.reduce(
    (total, p) =>
      total + Number(p.stock) *
      (precios.get(Number(p.product_id)) ?? 0),
    0
  );

  const moneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
  });

  const indicadores = [
    { titulo: "Productos activos del catalogo", valor: activos },
    { titulo: "Unidades disponibles", valor: unidades },
    { titulo: "Stock bajo", valor: bajos },
    { titulo: "Productos agotados", valor: agotados },
    {
      titulo: "Valor estimado a precio de venta",
      valor: valorCompleto ? moneda.format(valor) : "No disponible"
    }
  ];

  return (
    <section className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">
            Resumen operativo
          </h2>

          {!cargando && !error && (
            <p className="mt-1 text-sm text-gray-400">
              Sucursal: {sucursal}
            </p>
          )}
        </div>

        <button
          disabled={cargando}
          onClick={() => setActualizar(n => n + 1)}
          className="rounded-md border border-gray-700 bg-[#39423b] px-4 py-2 text-sm hover:bg-[#434d45] disabled:opacity-40"
        >
          Actualizar
        </button>
      </div>

      {cargando ? (
        <p role="status" className="text-gray-400">
          Cargando indicadores...
        </p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {indicadores.map(i => (
            <article
              key={i.titulo}
              className="rounded-xl border border-gray-800 bg-[#2a302b] p-5"
            >
              <p className="text-sm text-gray-400">
                {i.titulo}
              </p>
              <p className="mt-3 text-3xl font-bold tracking-tight text-[#d9a441]">
                {i.valor}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}