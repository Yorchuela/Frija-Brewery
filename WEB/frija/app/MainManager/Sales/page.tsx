import ManagerSales from "@/app/components/operations/ManagerSales";

// Ventas de la sucursal del gerente (solo lectura). La API filtra por la
// sucursal asignada a su usuario.
export default function Page() {
  return <ManagerSales />;
}
