import ReporteVentasProductos from "./reporte_ventas_productos";

// RoleGuard lee la sesión del navegador: esta página no se renderiza en el
// servidor, así que no se valida como navegación instantánea.
export const instant = false;

export default function VentasProductosPage() {
  return <ReporteVentasProductos />;
}
