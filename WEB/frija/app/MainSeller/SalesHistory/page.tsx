import { Suspense } from "react";
import HistorialVentas from "@/app/components/HistorialVentas";

// Esta pantalla depende de la sesión del navegador (token en sessionStorage),
// así que no se valida como navegación instantánea.
export const instant = false;

export default function Page() {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-gray-400">Cargando historial...</p>
      }
    >
      <HistorialVentas />
    </Suspense>
  );
}