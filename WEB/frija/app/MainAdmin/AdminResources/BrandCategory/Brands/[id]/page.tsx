import { Suspense } from "react";
import EditarMarca from "./editar";

export const instant = false;

export default function EditarMarcaPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-gray-400">Cargando...</p>}>
      <EditarMarca />
    </Suspense>
  );
}
