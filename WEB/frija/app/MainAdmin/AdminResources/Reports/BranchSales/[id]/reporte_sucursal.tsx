"use client";

import { useParams } from "next/navigation";
import ReporteConHistorial from "../../reporte_con_historial";

export default function ReporteSucursal() {
  const { id } = useParams<{ id: string }>();
  const branchId = Number(id);

  if (!Number.isInteger(branchId) || branchId < 1) {
    return <p className="text-sm text-red-400">Sucursal no válida.</p>;
  }

  // key: al cambiar de sucursal el reporte vuelve a la semana actual
  return <ReporteConHistorial key={branchId} branchId={branchId} />;
}
