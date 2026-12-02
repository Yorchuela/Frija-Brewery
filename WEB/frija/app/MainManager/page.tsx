import Image from "next/image";
import DashboardStats from "@/app/components/operations/DashboardStats";
import Link from "next/link";

export const instant = false;

export default function Page() {
  return (
    <section>
      <h1 className="mb-2 text-3xl font-bold tracking-tight">Panel de Gerencia</h1>
      <p className="mb-6 text-sm text-gray-400">FRIJA BREWERY - Panel operativo</p>
      <DashboardStats />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link href="/MainManager/Sales" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/ventas.svg"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Ventas</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Products" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/p.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Productos</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Inventory" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/p.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Inventario</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Staff" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/u.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Personal</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Clients" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/u.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Clientes</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Shipments" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/car.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Envios</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/Reports" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/ventas.svg"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Reportes</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
        <Link href="/MainManager/LowStock" className="group flex min-h-24 flex-col items-center justify-center rounded-lg border border-gray-800 bg-[#2a302b] p-4 text-center transition-colors hover:bg-[#d9a441] hover:border-[#d9a441]">
          <Image
            src="/Images/icons/p.png"
            alt=""
            width={32}
            height={32}
            className="mb-2 w-8 h-auto object-contain transition-all group-hover:brightness-0 group-hover:scale-105"
          />
          <h2 className="text-xs font-medium text-gray-300 group-hover:text-[#120f0d]">Stock bajo</h2>
          <p className="mt-1 text-xs text-gray-400 group-hover:text-[#120f0d]">Consultar módulo</p>
        </Link>
      </div>
    </section>
  );
}