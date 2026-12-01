"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getToken } from "@/lib/auth";
import { apiGet, SucursalAPI } from "@/lib/api";
import { ID_PANEL_GRAFICA, RUTA_REPORTES } from "./reporte_ventas";

interface SucursalItem {
  id: number;
  nombre: string;
}

const estiloOpcion = (activa: boolean) =>
  `text-sm transition-colors ${activa ? "text-[#d9a441] font-medium" : "text-gray-300 hover:text-white"}`;

/**
 * Menú de reportes. Lee la ruta actual (usePathname): bajo una sucursal
 * ([id]) eso solo se conoce al pedir la página, por eso va en un Suspense.
 */
function MenuReportes() {
  const pathname = usePathname();
  const [desplegado, setDesplegado] = useState(true);
  const [sucursales, setSucursales] = useState<SucursalItem[]>([]);

  // Sucursales activas de la base (si falla, el menú queda sin ellas)
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const controller = new AbortController();
    apiGet<SucursalAPI[]>("/branches", token, controller.signal)
      .then((lista) =>
        setSucursales(
          lista
            .filter((s) => s.status === "ACTIVE")
            .map((s) => ({ id: s.branch_id, nombre: s.city }))
        )
      )
      .catch(() => {});

    return () => controller.abort();
  }, []);

  const esTotales = pathname.startsWith(`${RUTA_REPORTES}/OverallSales`);
  const esSucursal = pathname.startsWith(`${RUTA_REPORTES}/BranchSales`);

  return (
    <>
      <Link href={`${RUTA_REPORTES}/OverallSales`} className={estiloOpcion(esTotales)}>
        &gt; Ventas Totales
      </Link>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setDesplegado((prev) => !prev)}
          aria-expanded={desplegado}
          className={`text-left cursor-pointer ${estiloOpcion(esSucursal && !desplegado)}`}
        >
          &gt; Ventas Por Sucursal
        </button>

        {desplegado && sucursales.length > 0 && (
          <div className="flex flex-col gap-2 pl-5 pt-0.5">
            {sucursales.map((suc) => {
              const href = `${RUTA_REPORTES}/BranchSales/${suc.id}`;
              return (
                <Link key={suc.id} href={href} className={estiloOpcion(pathname === href)}>
                  &gt; {suc.nombre}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export default function ReportesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <div className="flex-1 p-8 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* MINI MENÚ DE NAVEGACIÓN A LA IZQUIERDA */}
        <aside className="lg:col-span-3 flex flex-col gap-3 pt-2">
          <Suspense fallback={<span className="text-sm text-gray-500">Cargando menú...</span>}>
            <MenuReportes />
          </Suspense>

          {/* Aquí dibuja cada reporte su gráfica semanal (ver ReporteVentas).
              Vacío en páginas sin gráfica: `empty:hidden` no deja hueco. */}
          <div id={ID_PANEL_GRAFICA} className="mt-8 empty:hidden" />
        </aside>

        {/* ESPACIO A LA DERECHA PARA EL PAGE DE CADA REPORTE */}
        <section className="lg:col-span-9 w-full">{children}</section>
      </div>
    </div>
  );
}
