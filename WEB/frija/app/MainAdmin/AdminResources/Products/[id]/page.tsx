import { Suspense } from "react";
import EditarProducto from "./editar_producto";

export const instant = false;

export default function EditarProductoPage() {
  return (
    <Suspense
      fallback={<p className="p-8 text-sm text-gray-400">Cargando producto...</p>}
    >
      <EditarProducto />
    </Suspense>
  );
}
