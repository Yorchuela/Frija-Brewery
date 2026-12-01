import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import SessionHeader from "../components/SessionHeader";
import LogoutButton from "../components/LogoutButton";
import RoleGuard from "../components/RoleGuard";

// Este layout envuelve todas las páginas dentro de /MainAdmin (la sesión iniciada).
const SECCIONES = [
{ href: "/MainInventory", titulo: "Inicio" },
{ href: "/MainInventory/Products", titulo: "Productos" },
{ href: "/MainInventory/Stock", titulo: "Existencias" },
{ href: "/MainInventory/Entries", titulo: "Entradas" },
{ href: "/MainInventory/Exits", titulo: "Salidas" },
{ href: "/MainInventory/Adjustments", titulo: "Ajustes" },
{ href: "/MainInventory/Movements", titulo: "Movimientos" },
{ href: "/MainInventory/Imports", titulo: "Importaciones" },
{ href: "/MainInventory/LowStock", titulo: "Stock bajo" }
];
const ICONOS = ["⌂", "▦", "▤", "↓", "↑", "⚙", "↔", "⇣", "⚠"];

export default function MainInventoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Solo el rol ADMIN puede abrir este panel.
    <RoleGuard roles={["INVENTORY"]}>
      {/* FONDO GLOBAL */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#070708] via-[#0c0c0e] to-[#050506]"
      >
        <div className="absolute -top-24 left-1/4 h-[34rem] w-[34rem] rounded-full bg-white/[0.045] blur-[130px]" />
        <div className="absolute top-1/4 -right-24 h-[28rem] w-[28rem] rounded-full bg-[#2a2b2e]/30 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 h-[32rem] w-[32rem] rounded-full bg-[#18181b]/50 blur-[140px]" />
      </div>

      {/* SIDEBAR PARA PC */}
      <aside
        className="
          group fixed left-0 top-16 z-50
          hidden lg:flex
          h-[calc(100dvh-4rem)] w-20 flex-col
          overflow-hidden
          border-r border-white/10
          bg-[#0a0a0c]/90
          px-3 py-5
          shadow-2xl backdrop-blur-xl
          transition-[width] duration-300 ease-in-out
          hover:w-64 focus-within:w-64
          motion-reduce:transition-none
        "
      >
        {/* INFORMACIÓN DE SESIÓN */}


        {/* NAVEGACIÓN */}
                <nav className="flex min-h-0 flex-col gap-3 overflow-y-auto overflow-x-hidden">
          {SECCIONES.map((s, i) => (
            <Link
              key={s.href}
              href={s.href}
              title={s.titulo}
              className="flex h-11 min-h-11 min-w-[224px] items-center gap-4 rounded-xl px-4 text-sm font-medium text-white/70 transition-colors hover:bg-[#39423b] hover:text-[#d9a441] focus-visible:ring-2 focus-visible:ring-[#d9a441]"
            >
              <span className="flex w-5 shrink-0 justify-center text-xl">
                {ICONOS[i]}
              </span>
              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                {s.titulo}
              </span>
            </Link>
          ))}
          <div className="flex h-12 min-w-[224px] items-center gap-4 rounded-xl px-4 text-sm text-red-400/80 hover:bg-red-500/10">
            <span className="w-5 shrink-0 text-xl">↪</span>
            <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
              <LogoutButton />
            </div>
          </div>
        </nav>

        {/* LOGO INFERIOR */}
        <div className="mt-auto flex min-h-16 items-center justify-center border-t border-white/10 pt-5">
          {/* LOGO: DESCOMENTAR PARA MOSTRAR */}
          {/*
          <img
            src="/Images/logo_gral.png"
            alt="Logo Frija"
            className="w-36 min-w-36 object-contain opacity-0 transition-opacity duration-200 group-hover:opacity-80"
          />
          */}
        </div>
      </aside>

      {/* BARRA SUPERIOR PARA TABLET Y TELÉFONO */}
            <header className="fixed left-0 top-0 z-40 flex h-16 w-full items-center justify-between border-b border-white/10 bg-[#0a0a0c]/95 px-4 sm:px-8 shadow-xl backdrop-blur-xl">

        <Link href="/MainInventory" className="flex shrink-0 items-center">
          <Image
            src="/Images/logo_gral.png"
            alt="FRIJA BREWERY"
            width={150}
            height={48}
            className="h-10 w-auto object-contain"
            priority
          />
        </Link>

        <div className="flex min-w-0 items-center gap-3 sm:gap-6">

          <div className="min-w-0 [&_.text-gray-700]:text-gray-200 [&_.text-gray-500]:text-gray-400">
            <Suspense fallback={<span className="text-xs text-gray-400">Cargando sesion...</span>}>
              <SessionHeader />
            </Suspense>
          </div>

          <span className="h-6 w-px bg-white/20" />

          <div className="whitespace-nowrap text-sm text-red-400/80">
            <LogoutButton />
          </div>

        </div>
      </header>

      <nav className="fixed left-0 top-16 z-40 flex h-12 w-full items-center gap-2 overflow-x-auto border-b border-white/10 bg-[#0a0a0c]/95 px-4 lg:hidden">
        {SECCIONES.map((s, i) => (
          <Link
            key={s.href}
            href={s.href}
            title={s.titulo}
            aria-label={s.titulo}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-white/70 hover:bg-[#39423b] hover:text-[#d9a441]"
          >
            {ICONOS[i]}
          </Link>
        ))}
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="min-h-screen pl-0 pt-28 lg:pl-20 lg:pt-16">
        <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 font-sans text-white">{children}</div>
      </main>
    </RoleGuard>
  );
}
