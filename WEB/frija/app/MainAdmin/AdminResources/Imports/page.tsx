import ReporteImportaciones from "./reporte_importaciones";

// El panel de administración se muestra hasta conocer el rol (RoleGuard lee
// el token de sessionStorage, que solo existe en el navegador), así que en el
// servidor esta página no se renderiza y no se valida como navegación instantánea.
export const instant = false;

export default function ImportacionesPage() {
  return <ReporteImportaciones />;
}
