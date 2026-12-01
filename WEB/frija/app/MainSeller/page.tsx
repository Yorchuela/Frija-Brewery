import Link from "next/link";
import Image from "next/image";

interface TarjetaRecurso {
  id: string;
  titulo: string;
  imagen: string;
  href: string;
  destacada?: boolean;
}

const modulosPuntoDeVenta: TarjetaRecurso[] = [
  {
    id: "nueva-venta",
    titulo: "Nueva Venta",
    imagen: "/Images/icons/nueva-venta.png",
    href: "/MainSeller/PointOfSale/NewSale",
    destacada: true,
  },
  {
    id: "historial-ventas",
    titulo: "Historial de Ventas",
    imagen: "/Images/icons/historial-ventas.png",
    href: "/MainSeller/PointOfSale/SalesHistory",
  },
  {
    id: "clientes",
    titulo: "Clientes",
    imagen: "/Images/icons/clientes.png",
    href: "/MainSeller/PointOfSale/Customers",
  },
  {
    id: "envios",
    titulo: "Envíos",
    imagen: "/Images/icons/envios.png",
    href: "/MainSeller/PointOfSale/Shipments",
  },
];

export default function PuntoDeVentaPage() {
  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* TÍTULO Y RUTA DE ACCESO */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">
            Punto de Venta
          </h1>

          <p className="text-sm italic text-gray-400 mt-1">
            <Link
              href="/PointOfSale"
              className="hover:text-[#d9a441] transition-colors"
            >
              Inicio
            </Link>{" "}
            &gt; Punto de Venta
          </p>
        </div>

        {/* MÓDULOS */}
        <section aria-label="Módulos de punto de venta">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {modulosPuntoDeVenta.map((item) => (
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
                  className={`
                    object-contain
                    transition-all duration-300 ease-in-out
                    group-hover:brightness-0
                    group-hover:opacity-80
                    group-hover:scale-105
                    ${item.destacada ? "brightness-0 opacity-80" : ""}
                  `}
                />

                <span className="text-sm font-medium leading-tight">
                  {item.titulo}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}