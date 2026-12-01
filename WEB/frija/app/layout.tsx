"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRole } from "@/lib/auth";

// Guarda de interfaz: solo deja ver las pantallas de MainAdmin a un ADMIN.
// La seguridad real la aplica la API (403 según el rol).
const ROL_PERMITIDO = "ADMIN";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [autorizado, setAutorizado] = useState(false);

  useEffect(() => {
    if (getRole()?.toUpperCase() === ROL_PERMITIDO) {
      setAutorizado(true);
    } else {
      router.replace("/");
    }
  }, [router]);

  return autorizado ? <>{children}</> : null;
}
