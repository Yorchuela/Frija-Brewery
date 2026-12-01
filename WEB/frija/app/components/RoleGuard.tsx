"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getRole, rutaPorRol } from "@/lib/auth";

interface RoleGuardProps {
  // Roles que pueden ver este panel (como vienen en el token: ADMIN, SALES...).
  roles: string[];
  children: React.ReactNode;
}

// En el servidor no hay sessionStorage: el rol se conoce hasta llegar al navegador.
const EN_SERVIDOR = "__servidor__";
const sinSuscripcion = () => () => {};

/**
 * Protege un panel por rol:
 * - sin sesión, regresa al login;
 * - con un rol que no corresponde, manda al panel de ese rol;
 * - con un rol sin panel, cierra la sesión y regresa al login.
 *
 * No muestra nada del panel hasta confirmar el rol, para que un usuario sin
 * permiso no alcance a ver la pantalla. La API sigue siendo la que protege
 * los datos: esto solo controla qué pantallas se pueden abrir.
 */
export default function RoleGuard({ roles, children }: RoleGuardProps) {
  const router = useRouter();
  const rol = useSyncExternalStore(sinSuscripcion, getRole, () => EN_SERVIDOR);

  const verificando = rol === EN_SERVIDOR;
  const permitido = !verificando && rol !== null && roles.includes(rol);

  useEffect(() => {
    if (verificando || permitido) return;

    const destino = rutaPorRol(rol);
    if (rol && !destino) {
      // Rol sin panel asignado: no tiene a dónde ir.
      clearSession();
    }
    router.replace(destino ?? "/");
  }, [verificando, permitido, rol, router]);

  if (!permitido) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-400">Verificando acceso...</p>
      </div>
    );
  }

  return <>{children}</>;
}
