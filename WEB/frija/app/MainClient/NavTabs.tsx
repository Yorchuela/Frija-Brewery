"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PESTANAS = [
  { href: "/MainClient/Main", etiqueta: "Inicio" },
  { href: "/MainClient/AboutUs", etiqueta: "Sobre nosotros" },
];

export default function NavTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegación principal" className="flex items-center gap-1">
      {PESTANAS.map((p) => {
        const activa = pathname === p.href || pathname.startsWith(`${p.href}/`);

        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={activa ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activa
                ? "bg-[#d9a441] text-[#120f0d]"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            {p.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}