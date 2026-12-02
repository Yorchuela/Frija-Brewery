"use client";

import { useState } from "react";
import HistorialVentas from "@/app/components/HistorialVentas";
import ReporteVentas from "./reporte_ventas";

export default function ReporteConHistorial({ branchId }: { branchId?: number }) {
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
