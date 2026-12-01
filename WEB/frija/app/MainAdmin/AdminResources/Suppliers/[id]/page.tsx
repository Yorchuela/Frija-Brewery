import { Suspense } from "react";
import EditarProveedor from "./editar_proveedor";

// useParams solo tiene valor al abrir la página, así que va dentro de
// <Suspense>, como exige cacheComponents.
export default function EditarProveedorPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-gray-400">Cargando proveedor...</p>
      }
    >
      <EditarProveedor />
    </Suspense>
  );
}
