import OperationsTable from "@/app/components/operations/OperationsTable";

export const instant = false;

export default function Page() {
  return (
    <OperationsTable
      titulo="Historial de movimientos"
      modulo="movements"
    />
  );
}