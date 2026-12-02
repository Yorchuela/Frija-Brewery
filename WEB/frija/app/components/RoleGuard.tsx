"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import FrijaLoader from "./FrijaLoader";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, getRole, rutaPorRol } from "@/lib/auth";

interface RoleGuardProps {
  roles: string[];
  children: React.ReactNode;
}

const EN_SERVIDOR = "__servidor__";
const sinSuscripcion = () => () => {};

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

  const malConfigurado =
    !verificando && !permitido && destino !== null && ruta.startsWith(destino);

  useEffect(() => {
    if (verificando || permitido || malConfigurado) return;

    if (rol && !destino) {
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
