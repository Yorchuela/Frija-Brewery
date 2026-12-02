import { Suspense } from "react";
import EditarCategoria from "./editar";

export const instant = false;

export default function EditarCategoriaPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-gray-400">Cargando...</p>}>
      <EditarCategoria />
    </Suspense>
  );
}
