"use client";

import { useState } from "react";
import HistorialVentas from "@/app/components/HistorialVentas";
import ReporteVentas from "./reporte_ventas";

/**
 * Reporte del administrador: ventas de la semana (gráfica, selector de
 * semana y ventas por producto en la columna izquierda del layout) y el historial
 * de ventas con filtros y la opción de cancelar. Sin `branchId`, de todas
 * las sucursales.
 */
export default function ReporteConHistorial({ branchId }: { branchId?: number }) {
  // Sube al cancelar una venta para que la gráfica vuelva a pedir sus datos
  const [version, setVersion] = useState(0);

  return (
    <div className="w-full">
      <ReporteVentas branchId={branchId} version={version} />

      <section aria-label="Historial de ventas">
        <h2 className="text-lg italic font-medium text-gray-100 mb-6">Historial de ventas</h2>
        <HistorialVentas
          modo="admin"
          sucursalId={branchId}
          incrustado
          onCambio={() => setVersion((v) => v + 1)}
        />
      </section>
    </div>
  );
}
