import ReporteConHistorial from "../reporte_con_historial";

// Ventas de todas las sucursales: historial en el área principal (gráfica,
// semana y ventas por producto van en la columna izquierda del layout)
// (los datos se cargan en el navegador con el token).
export default function VentasTotalesPage() {
  return <ReporteConHistorial />;
}
