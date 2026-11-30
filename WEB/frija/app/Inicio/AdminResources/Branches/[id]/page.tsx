import { Suspense } from "react";
import EditarSucursal from "./editar_sucursal";

// useParams solo tiene valor al abrir la página, así que va dentro de
// <Suspense>, como exige cacheComponents.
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
