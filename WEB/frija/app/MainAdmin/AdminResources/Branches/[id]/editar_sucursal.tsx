"use client";

import { useParams } from "next/navigation";
import FormularioSucursal from "../branch_form";

export default function EditarSucursal() {
  const { id } = useParams<{ id: string }>();
  return <FormularioSucursal id={id} />;
}
