"use client";

import { useParams } from "next/navigation";
import FormularioProducto from "../product_form";

export default function EditarProducto() {
  const { id } = useParams<{ id: string }>();
  return <FormularioProducto id={id} />;
}
