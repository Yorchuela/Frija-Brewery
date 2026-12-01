import ReporteStockBajo from "./reporte_stock_bajo";

// Igual que el resto del panel: RoleGuard lee la sesión del navegador, así que
// esta página no se renderiza en el servidor ni se valida como navegación instantánea.
export const instant = false;

export default function StockBajoPage() {
  return <ReporteStockBajo />;
}
