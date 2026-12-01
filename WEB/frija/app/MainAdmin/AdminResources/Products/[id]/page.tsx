import { Suspense } from "react";
import EditarProducto from "./editar_producto";

// useParams solo tiene valor al abrir la página, así que va dentro de
// <Suspense>, como exige cacheComponents.
export default function EditarProductoPage() {
  return (
    <Suspense
      fallback={<p className="p-8 text-sm text-gray-400">Cargando producto...</p>}
    >
      <EditarProducto />
    </Suspense>
  );
}
