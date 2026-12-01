"use client";

import { useParams } from "next/navigation";
import FormularioCliente from "../customer_form";

export default function EditarCliente() {
  const { id } = useParams<{ id: string }>();
  return <FormularioCliente id={id} />;
}
