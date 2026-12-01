"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import InventoryCharts from "./InventoryCharts";
import { useToast } from "../ToastProvider";
import FrijaSkeleton from "../FrijaSkeleton";
import { apiGet, SesionExpirada } from "@/lib/api";
import { getToken, decodeToken, clearSession } from "@/lib/auth";
import type {
  ProductoAPI,
  InventarioAPI,
  SucursalAPI
} from "@/lib/api";

export default function DashboardStats() {
  const router = useRouter();
  const { notify } = useToast();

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

          if (actualizar > 0) {
            notify({
              type: "info",
              title: "Información actualizada",
              message: "Los indicadores se consultaron correctamente."
            });
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        if (actualizar > 0) {
          notify({
            type: "error",
            title: "Error de actualización",
            message: err instanceof Error
              ? err.message
              : "No se pudo consultar el servidor."
          });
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
  }, [router, actualizar, notify]);

  function numeroValido(valor: unknown): number | null {
    if (valor == null || String(valor).trim() === "") return null;

    const numero = Number(valor);

    return Number.isFinite(numero) && numero >= 0
      ? numero
      : null;
  }

  function stockValido(valor: unknown): number | null {
    const numero = numeroValido(valor);

    return numero !== null && Number.isSafeInteger(numero)
      ? numero
      : null;
  }

  const activos = productos.filter(
    p => p.status === "ACTIVE"
  ).length;

  const precios = new Map(
    productos.map(p => [
      Number(p.product_id),
      numeroValido(p.sale_price)
    ])
  );

  const registros = inventario.map(p => ({
    stock: stockValido(p.stock),
    minimo: stockValido(p.minimum_stock),
    precio: precios.get(Number(p.product_id)) ?? null
  }));

  const incompletos = registros.filter(
    p => p.stock === null ||
      p.minimo === null ||
      p.precio === null
  ).length;

  const unidades = registros.reduce(
    (total, p) => total + (p.stock ?? 0), 0
  );

  const unidadesCompletas =
    registros.every(p => p.stock !== null) &&
    Number.isSafeInteger(unidades);

  const bajos = registros.filter(
    p => p.stock !== null &&
      p.minimo !== null &&
      p.stock > 0 &&
      p.stock <= p.minimo
  ).length;

  const agotados = registros.filter(
    p => p.stock === 0
  ).length;

  const bajosCompletos = registros.every(
    p => p.stock !== null &&
      (p.stock === 0 || p.minimo !== null)
  );

  const valor = registros.reduce(
    (total, p) =>
      total + (p.stock ?? 0) * (p.precio ?? 0),
    0
  );

  const valorCompleto =
    unidadesCompletas &&
    registros.every(
      p => p.stock === 0 || p.precio !== null
    ) &&
    Number.isFinite(valor);

  const moneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
  });

  const formato = new Intl.NumberFormat("es-MX");

  const indicadores = [
    {
      titulo: "Productos activos del catálogo",
      valor: formato.format(activos)
    },
    {
      titulo: "Unidades disponibles",
      valor: unidadesCompletas
        ? formato.format(unidades)
        : "No disponible"
    },
    {
      titulo: "Stock bajo",
      valor: bajosCompletos
        ? formato.format(bajos)
        : "No disponible"
    },
    {
      titulo: "Productos agotados",
      valor: registros.every(p => p.stock !== null)
        ? formato.format(agotados)
        : "No disponible"
    },
    {
      titulo: "Valor estimado a precio de venta",
      valor: valorCompleto
        ? moneda.format(valor)
        : "No disponible"
    },
    {
      titulo: "Registros con datos incompletos",
      valor: formato.format(incompletos)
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
        <FrijaSkeleton
          tipo="indicadores"
          mensaje="Consultando indicadores de la sucursal..."
        />
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {indicadores.map((i, indice) => {
            const estilos = [
              {
                color: "text-[#d9a441]",
                fondo: "bg-yellow-500/10",
                borde: "border-l-[#d9a441]",
                icono: "M12 3 3 7.5 12 12 21 7.5 12 3ZM3 7.5V17L12 21 21 17V7.5M12 12V21"
              },
              {
                color: "text-blue-400",
                fondo: "bg-blue-500/10",
                borde: "border-l-blue-400",
                icono: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z"
              },
              {
                color: "text-yellow-300",
                fondo: "bg-yellow-500/10",
                borde: "border-l-yellow-300",
                icono: "M12 3 22 21H2L12 3ZM12 9V14M12 17V18"
              },
              {
                color: "text-red-400",
                fondo: "bg-red-500/10",
                borde: "border-l-red-400",
                icono: "M12 3 3 7.5 12 12 21 7.5 12 3ZM3 7.5V17L12 21M12 12V21M16 14L22 20M22 14L16 20"
              },
              {
                color: "text-green-300",
                fondo: "bg-green-500/10",
                borde: "border-l-green-300",
                icono: "M3 5H19V9M3 5V19H21V9H3M21 12H15V16H21"
              },
              {
                color: "text-gray-300",
                fondo: "bg-gray-500/10",
                borde: "border-l-gray-400",
                icono: "M8 4H5V21H19V4H16M8 2H16V6H8ZM8 13L11 16 16 10"
              }
            ];

            const estilo = estilos[indice] ?? estilos[0];

            return (
              <article
                key={i.titulo}
                className={`rounded-xl border border-gray-800 border-l-4 bg-[#2a302b] p-5 transition-colors hover:bg-[#39423b] ${estilo.borde}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-gray-400">
                    {i.titulo}
                  </p>

                  <div className={`shrink-0 rounded-lg p-2 ${estilo.fondo} ${estilo.color}`}>
                    <svg
                      aria-hidden="true"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={estilo.icono} />
                    </svg>
                  </div>
                </div>

                <p className={`mt-3 break-words text-2xl font-bold tracking-tight ${estilo.color}`}>
                  {i.valor}
                </p>
              </article>
            );
          })}
        </div>

        <InventoryCharts
          productos={productos}
          inventario={inventario}
        />
        </>
      )}
    </section>
  );
}