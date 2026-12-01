import { Suspense } from "react";
import ReporteSucursal from "./reporte_sucursal";

// El id de la sucursal solo se conoce al pedir la página: con cacheComponents,
// quien lo lee (useParams) tiene que ir dentro de un Suspense.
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
