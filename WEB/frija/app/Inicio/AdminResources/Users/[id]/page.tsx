import { Suspense } from "react";
import EditarUsuario from "./editar_usuario";

// El id del usuario solo se conoce al abrir la página, así que el formulario
// (que usa useParams) va dentro de <Suspense>, como exige cacheComponents.
export default function EditarUsuarioPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-gray-400">Cargando usuario...</p>
      }
    >
      <EditarUsuario />
    </Suspense>
  );
}
