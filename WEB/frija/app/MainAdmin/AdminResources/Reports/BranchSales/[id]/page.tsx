import { Suspense } from "react";
import ReporteSucursal from "./reporte_sucursal";

export const instant = false;

export default function VentasSucursalPage() {
  return (
    <Suspense
      fallback={
        <p className="h-64 flex items-center justify-center text-sm text-gray-400">
          Cargando ventas...
        </p>
      }
    >
      <ReporteSucursal />
    </Suspense>
  );
}
