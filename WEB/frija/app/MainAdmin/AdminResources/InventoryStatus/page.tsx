import ReporteEstadoInventario from "./reporte_estado_inventario";

// Igual que el resto del panel: RoleGuard lee la sesión del navegador, así que
// esta página no se renderiza en el servidor ni se valida como navegación instantánea.
export const instant = false;

export default function EstadoInventarioPage() {
  return <ReporteEstadoInventario />;
}
