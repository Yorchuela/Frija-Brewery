import { Suspense } from "react";
import EditarUsuario from "./editar_usuario";

export const instant = false;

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
