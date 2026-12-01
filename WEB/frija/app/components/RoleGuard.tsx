"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import FrijaLoader from "./FrijaLoader";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, getRole, rutaPorRol } from "@/lib/auth";

interface RoleGuardProps {
  // Roles que pueden ver este panel, tal como vienen en el token
  // (los del enum users.role: ADMIN, SALES, CUSTOMER...).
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
 *
 * usePathname() solo tiene valor al abrir la página, así que la verificación
 * va dentro de <Suspense>, como exige cacheComponents.
 */
export default function RoleGuard(props: RoleGuardProps) {
  return (
    <Suspense fallback={<Verificando />}>
      <VerificarRol {...props} />
    </Suspense>
  );
}

function Verificando() {
  return (
    <FrijaLoader
      pantallaCompleta
      titulo="Verificando acceso..."
      mensaje="Preparando tu espacio de trabajo"
    />
  );
}

function VerificarRol({ roles, children }: RoleGuardProps) {
  const router = useRouter();
  const ruta = usePathname();
  const rol = useSyncExternalStore(sinSuscripcion, getRole, () => EN_SERVIDOR);

  const verificando = rol === EN_SERVIDOR;
  const permitido = !verificando && rol !== null && roles.includes(rol);
  const destino = verificando ? null : rutaPorRol(rol);

  // El panel de este rol es justo donde ya estamos, pero el panel no lo
  // acepta: redirigir no llevaría a ningún lado. Pasa cuando `roles` no
  // coincide con lib/auth.ts (por ejemplo "CLIENT" en vez de "CUSTOMER").
  const malConfigurado =
    !verificando && !permitido && destino !== null && ruta.startsWith(destino);

  useEffect(() => {
    if (verificando || permitido || malConfigurado) return;

    if (rol && !destino) {
      // Rol sin panel asignado: no tiene a dónde ir.
      clearSession();
    }
    router.replace(destino ?? "/");
  }, [verificando, permitido, malConfigurado, rol, destino, router]);

  if (malConfigurado) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <p role="alert" className="max-w-md text-center text-sm text-red-400">
          Este panel no está configurado para el rol {rol}. Revisa que los
          roles del layout coincidan con los de la base de datos ({roles.join(", ")}{" "}
          no incluye {rol}).
        </p>
      </div>
    );
  }

  if (!permitido) {
    return <Verificando />;
  }

  return <>{children}</>;
}
