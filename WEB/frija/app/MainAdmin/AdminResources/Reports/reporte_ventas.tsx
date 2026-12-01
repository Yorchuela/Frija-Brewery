"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  esCancelacion,
  SesionExpirada,
  SucursalAPI,
  VentaDiaAPI,
  VentaProductoAPI,
} from "@/lib/api";
import { DatoBarraVenta, GraficoSemanal, TablaProductos, VentaProducto } from "./graph";

export const RUTA_REPORTES = "/MainAdmin/AdminResources/Reports";

/** Contenedor en la columna izquierda del layout de Reportes, bajo el menú. */
export const ID_PANEL_GRAFICA = "reportes-panel-grafica";

const sinSuscripcion = () => () => {};
const buscarPanel = () => document.getElementById(ID_PANEL_GRAFICA);

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Fecha local como "YYYY-MM-DD" (lo que espera la API). */
const aISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const sumarDias = (d: Date, dias: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);

/** Lunes de la semana de `d`, a medianoche local. */
const lunesDe = (d: Date) => sumarDias(d, -((d.getDay() + 6) % 7));

const fechaCorta = (d: Date, conAnio = false) =>
  d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    ...(conAnio ? { year: "numeric" } : {}),
  });

interface Resultado {
  clave: string; // a qué semana y sucursal corresponden estos datos
  dias: DatoBarraVenta[];
  productos: VentaProducto[];
  sucursal: string | null;
  error: string;
}

/**
 * Ventas de una semana (lunes a domingo): barras por día y unidades por
 * producto. Sin `branchId`, de todas las sucursales.
 */
export default function ReporteVentas({
  branchId,
  version = 0,
}: {
  branchId?: number;
  // Al cambiar (p. ej. tras cancelar una venta) se vuelven a pedir los datos
  version?: number;
}) {
  const router = useRouter();
  // Columna izquierda del layout (no existe en el servidor: ahí vale null)
  const panelGrafica = useSyncExternalStore(sinSuscripcion, buscarPanel, () => null);
  const [lunes, setLunes] = useState(() => lunesDe(new Date()));
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const desde = aISO(lunes);
  const domingo = sumarDias(lunes, 6);
  const hasta = aISO(domingo);
  const clave = `${branchId ?? "todas"}|${desde}|${version}`;
  const esSemanaActual = desde === aISO(lunesDe(new Date()));

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const filtro = `from=${desde}&to=${hasta}${branchId ? `&branch_id=${branchId}` : ""}`;

    Promise.all([
      apiGet<VentaDiaAPI[]>(`/reports/daily-sales?${filtro}`, token, signal),
      apiGet<VentaProductoAPI[]>(`/reports/products-sales?${filtro}`, token, signal),
      branchId
        ? apiGet<SucursalAPI>(`/branches/${branchId}`, token, signal)
        : Promise.resolve(null),
    ])
      .then(([dias, productos, sucursal]) => {
        // La API solo manda los días con ventas: se completan los 7 con 0
        const totalPorDia = new Map(dias.map((d) => [d.date, Number(d.total)]));
        setResultado({
          clave,
          dias: DIAS.map((nombre, i) => ({
            etiqueta: nombre,
            total: totalPorDia.get(aISO(sumarDias(lunes, i))) ?? 0,
          })),
          productos: [...productos]
            .sort((a, b) => b.units_sold - a.units_sold)
            .map((p) => ({
              id: p.product_id,
              nombre: p.product_name,
              ventasTotales: p.units_sold,
            })),
          sucursal: sucursal?.city ?? null,
          error: "",
        });
      })
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setResultado({
          clave,
          dias: [],
          productos: [],
          sucursal: null,
          error: err instanceof Error ? err.message : "No se pudieron cargar las ventas.",
        });
      });

    return () => controller.abort();
  }, [branchId, clave, desde, hasta, lunes, router]);

  // Datos de otra semana o sucursal: todavía se está cargando
  const actual = resultado?.clave === clave ? resultado : null;
  const totalSemana = actual?.dias.reduce((s, d) => s + d.total, 0) ?? 0;

  const titulo = branchId
    ? `Sucursal ${actual?.sucursal ?? ""}`.trim()
    : "Ventas Totales";

  return (
    <div className="w-full">
      {/* TÍTULO Y BREADCRUMB */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
        <p className="text-sm italic text-gray-400 mt-1">
          <Link href="/MainAdmin" className="hover:text-[#d9a441] transition-colors">
            Inicio
          </Link>{" "}
          &gt;{" "}
          <Link
            href="/MainAdmin/AdminResources"
            className="hover:text-[#d9a441] transition-colors"
          >
            Administración
          </Link>{" "}
          &gt;{" "}
          <Link
            href={`${RUTA_REPORTES}/OverallSales`}
            className="hover:text-[#d9a441] transition-colors"
          >
            Reportes
          </Link>{" "}
          &gt;{" "}
          {branchId ? (
            <>
              <span>Ventas Por Sucursal</span> &gt; <span>{actual?.sucursal ?? "…"}</span>
            </>
          ) : (
            <span>Ventas Totales</span>
          )}
        </p>
      </div>

      {/* PANEL DE LA SEMANA: se dibuja en la columna izquierda, bajo las
          sucursales (gráfica, selector de semana, total y ventas por producto) */}
      {panelGrafica &&
        createPortal(
          <section aria-label="Ventas de la semana" className="pt-6 border-t border-white/10">
            <h2 className="text-sm italic font-medium text-gray-200 mb-8">Ventas de la semana</h2>

            {/* GRÁFICA */}
            {!actual ? (
              <p className="h-48 flex items-center justify-center text-xs text-gray-400">
                Cargando...
              </p>
            ) : actual.error ? (
              <p
                role="alert"
                className="h-48 flex items-center justify-center text-xs text-red-400 text-center"
              >
                {actual.error}
              </p>
            ) : (
              <GraficoSemanal datos={totalSemana > 0 ? actual.dias : []} />
            )}

            {/* SEMANA QUE SE MUESTRA */}
            <div className="mt-6 flex items-center justify-between gap-2 text-xs text-gray-300">
              <button
                type="button"
                onClick={() => setLunes((l) => sumarDias(l, -7))}
                aria-label="Semana anterior"
                className="w-7 h-7 shrink-0 rounded-full border border-gray-700 hover:border-[#d9a441] hover:text-[#d9a441] transition-colors cursor-pointer"
              >
                ‹
              </button>
              <span className="italic text-center">
                {fechaCorta(lunes)} – {fechaCorta(domingo, true)}
              </span>
              <button
                type="button"
                onClick={() => setLunes((l) => sumarDias(l, 7))}
                disabled={esSemanaActual}
                aria-label="Semana siguiente"
                className="w-7 h-7 shrink-0 rounded-full border border-gray-700 hover:border-[#d9a441] hover:text-[#d9a441] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                ›
              </button>
            </div>
            {!esSemanaActual && (
              <button
                type="button"
                onClick={() => setLunes(lunesDe(new Date()))}
                className="mt-2 block mx-auto text-xs italic text-gray-400 hover:text-[#d9a441] transition-colors cursor-pointer"
              >
                Volver a esta semana
              </button>
            )}

            {/* TOTAL DE LA SEMANA */}
            {actual && !actual.error && (
              <p className="mt-4 text-xs text-gray-400">
                Total de la semana:{" "}
                <span className="text-sm font-semibold text-[#f7b538] tabular-nums">
                  {totalSemana.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}
                </span>{" "}
                <span className="italic">(sin IVA)</span>
              </p>
            )}

            {/* VENTAS POR PRODUCTO */}
            {actual && !actual.error && (
              <div className="mt-8">
                <TablaProductos productos={actual.productos} />
              </div>
            )}
          </section>,
          panelGrafica
        )}
    </div>
  );
}
