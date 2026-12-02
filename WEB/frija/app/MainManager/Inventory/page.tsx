import OperationsTable from "@/app/components/operations/OperationsTable";

export const instant = false;

export default function Page() {
  return (
    <OperationsTable
      titulo="Inventario"
      modulo="inventory"
    />
  );
}