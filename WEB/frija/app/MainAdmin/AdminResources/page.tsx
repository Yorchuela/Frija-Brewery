import Link from "next/link";
import Image from "next/image";

export const instant = false;

interface TarjetaRecurso {
  id: string;
  titulo: string;
  imagen: string;
  href: string;
  destacada?: boolean;
}

const recursosPrincipales: TarjetaRecurso[] = [
  {
    id: "usuarios",
    titulo: "Usuarios",
    imagen: "/Images/icons/u.png",
    href: "/MainAdmin/AdminResources/Users",
  },
  {
    id: "proveedores",
    titulo: "Proveedores",
    imagen: "/Images/icons/s.png",
    href: "/MainAdmin/AdminResources/Suppliers",
  },
  {
    id: "sucursales",
    titulo: "Sucursales",
    imagen: "/Images/icons/b.png",
    href: "/MainAdmin/AdminResources/Branches",
  },
  {
    id: "marcas-categorias",
    titulo: "Marcas y Categorias",
    imagen: "/Images/icons/c.png",
    href: "/MainAdmin/AdminResources/BrandCategory",
  },
  {
    id: "productos",
    titulo: "Productos",
    imagen: "/Images/icons/p.png",
    href: "/MainAdmin/AdminResources/Products",
  },
];

const reportesRecursos: TarjetaRecurso[] = [
  {
    id: "reporte-ventas",
    titulo: "Ventas",
    imagen: "/Images/icons/car.png",
    href: "/MainAdmin/AdminResources/Reports/OverallSales",
  },
  {
    id: "reporte-productos",
    titulo: "Productos",
    imagen: "/Images/icons/history.png",
    href: "/MainAdmin/AdminResources/ProductsReports",
  },
  {
    id: "reporte-importaciones",
    titulo: "Importaciones",
    imagen: "/Images/icons/imports.png",
    href: "/MainAdmin/AdminResources/Imports",
  },
  {
    id: "estado-inventario",
    titulo: "Estado del inventario",
    imagen: "/Images/icons/inventory_status.svg",
    href: "/MainAdmin/AdminResources/InventoryStatus",
  },
];

export default function AdministracionRecursosPage() {
  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* TÍTULO Y RUTA DE ACCESO */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">
            Administración de Recursos
          </h1>

          <p className="text-sm italic text-gray-400 mt-1">
            <Link
              href="/MainAdmin"
              className="hover:text-[#d9a441] transition-colors"
            >
              Inicio
            </Link>{" "}
            &gt; Administración
          </p>
        </div>

        {/* MÓDULOS PRINCIPALES */}
        <section aria-label="Módulos de administración" className="mb-10">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {recursosPrincipales.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`group rounded-xl border p-5 h-36 flex flex-col items-center justify-between text-center transition-colors ${
                  item.destacada
                    ? "bg-[#d9a441] border-[#d9a441] text-[#120f0d]"
                    : "bg-[#2a302b] border-gray-800 text-gray-200 hover:bg-[#d9a441] hover:border-[#d9a441] hover:text-[#120f0d]"
                }`}
              >
                <Image
                  src={item.imagen}
                  alt={item.titulo}
                  width={48}
                  height={48}
                  className="
                    object-contain
                    transition-all duration-300 ease-in-out
                    group-hover:brightness-0
                    group-hover:opacity-80
                    group-hover:scale-105
                  "
                />

                <span className="text-sm font-medium leading-tight">
                  {item.titulo}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* REPORTES */}
        <section aria-label="Reportes">
          <h2 className="text-base font-medium text-gray-300 mb-4">
            Reportes
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {reportesRecursos.map((reporte) => (
              <Link
                key={reporte.id}
                href={reporte.href}
                className="group bg-[#2a302b] border border-gray-800 rounded-xl p-5 h-36 flex flex-col items-center justify-between text-center text-gray-200 transition-colors hover:bg-[#d9a441] hover:border-[#d9a441] hover:text-[#120f0d]"
              >
                <Image
                  src={reporte.imagen}
                  alt={reporte.titulo}
                  width={48}
                  height={48}
                  className="
                    object-contain
                    transition-all duration-300 ease-in-out
                    group-hover:brightness-0
                    group-hover:opacity-80
                    group-hover:scale-105
                  "
                />

                <span className="text-sm font-medium leading-tight">
                  {reporte.titulo}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
