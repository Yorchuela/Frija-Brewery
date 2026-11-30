"use client";

import { useParams } from "next/navigation";
import FormularioProveedor from "../supplier_form";

export default function EditarProveedor() {
  const { id } = useParams<{ id: string }>();
  return <FormularioProveedor id={id} />;
}
