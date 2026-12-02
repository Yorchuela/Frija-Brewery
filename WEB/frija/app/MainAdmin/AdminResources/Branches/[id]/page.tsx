import { Suspense } from "react";
import EditarSucursal from "./editar_sucursal";

export const instant = false;

export default function EditarSucursalPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-gray-400">Cargando sucursal...</p>
      }
    >
      <EditarSucursal />
    </Suspense>
  );
}
