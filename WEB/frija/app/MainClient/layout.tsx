import { Suspense } from "react";
import Link from "next/link";
import RoleGuard from "../components/RoleGuard";
import SessionHeader from "../components/SessionHeader";
import LogoutButton from "../components/LogoutButton";

// Este layout envuelve todas las páginas dentro de /MainClient.
export default function MainClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Solo el rol CUSTOMER puede abrir este panel.
    <RoleGuard roles={["CUSTOMER"]}>
      {/* BARRA SUPERIOR */}
      <header className="fixed left-0 top-0 z-40 flex w-full items-center justify-between border-b border-white/10 bg-[#0a0a0c]/95 px-4 py-3 shadow-xl backdrop-blur-xl">
        {/* NAVEGACIÓN */}
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/MainClient"
            title="Inicio"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            ⌂
          </Link>
        </nav>

        {/* INFORMACIÓN DE SESIÓN + CERRAR SESIÓN */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0 max-w-[40vw] truncate text-xs text-gray-300">
            <Suspense fallback={<span className="text-gray-500">Cargando...</span>}>
              <SessionHeader />
            </Suspense>
          </div>

          <span aria-hidden className="h-4 w-px bg-white/20" />

          <div className="whitespace-nowrap text-xs text-red-400/80">
            <LogoutButton />
          </div>
        </div>
      </header>

      {children}
    </RoleGuard>
  );
}
