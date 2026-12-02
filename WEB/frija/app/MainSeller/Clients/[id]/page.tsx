import { Suspense } from "react";
import EditarCliente from "./editar_cliente";

export const instant = false;

export default function EditarClientePage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-gray-400">Cargando cliente...</p>}>
      <EditarCliente />
    </Suspense>
  );
}
