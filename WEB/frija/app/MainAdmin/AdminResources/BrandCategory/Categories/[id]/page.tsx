import { Suspense } from "react";
import EditarCategoria from "./editar";

// useParams solo tiene valor al abrir la página, así que va dentro de
// <Suspense>, como exige cacheComponents.
export default function EditarCategoriaPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-gray-400">Cargando...</p>}>
      <EditarCategoria />
    </Suspense>
  );
}
