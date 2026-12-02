import DashboardStats from "@/app/components/operations/DashboardStats";
import OperationsTable from "@/app/components/operations/OperationsTable";

export const instant = false;

export default function Page() {
  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reportes de gerencia</h1>
        <p className="mt-2 text-gray-400">
          Indicadores y reportes operativos de la sucursal
        </p>
      </div>

      <DashboardStats />

      <OperationsTable
        titulo="Reporte de existencias"
        modulo="inventory"
      />

      <OperationsTable
        titulo="Reporte de stock bajo"
        modulo="lowstock"
      />
    </section>
  );
}