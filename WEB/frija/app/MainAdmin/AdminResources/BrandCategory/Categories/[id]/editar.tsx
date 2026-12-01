"use client";

import { useParams } from "next/navigation";
import FormularioCatalogo from "../../catalog_form";

export default function EditarCategoria() {
  const { id } = useParams<{ id: string }>();
  return <FormularioCatalogo tipo="categoria" id={id} />;
}
