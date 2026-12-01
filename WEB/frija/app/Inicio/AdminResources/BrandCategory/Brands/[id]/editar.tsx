"use client";

import { useParams } from "next/navigation";
import FormularioCatalogo from "../../catalog_form";

export default function EditarMarca() {
  const { id } = useParams<{ id: string }>();
  return <FormularioCatalogo tipo="marca" id={id} />;
}
