import Link from "next/link";
import Image from "next/image";

export const instant = false;

interface TarjetaRecurso {
  id: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  href: string;
  color: string;
  borde: string;
  fondo: string;
  destacada?: boolean;
}

const modulosPuntoDeVenta: TarjetaRecurso[] = [
  {
    id: "nueva-venta",
    titulo: "Nueva Venta",
    descripcion: "Registrar una nueva venta",
    imagen: "/Images/icons/car.png",
    href: "/MainSeller/PointOfSale",
    color: "text-[#d9a441]",
    borde: "border-l-[#d9a441]",
    fondo: "bg-yellow-500/10",
    destacada: true,
  },
  {
    id: "historial-ventas",
    titulo: "Historial de Ventas",
    descripcion: "Consultar ventas registradas",
    imagen: "/Images/icons/history.png",
    href: "/MainSeller/SalesHistory",
    color: "text-blue-400",
    borde: "border-l-blue-400",
    fondo: "bg-blue-500/10",
  },
  {
    id: "clientes",
    titulo: "Clientes",
    descripcion: "Consultar y gestionar clientes",
    imagen: "/Images/icons/u.png",
    href: "/MainSeller/Clients",
    color: "text-green-300",
    borde: "border-l-green-300",
    fondo: "bg-green-500/10",
  },
  {
    id: "envios",
    titulo: "Envíos",
    descripcion: "Consultar el estado de los envíos",
    imagen: "/Images/icons/imports.png",
    href: "/MainSeller/Shipments",
    color: "text-purple-400",
    borde: "border-l-purple-400",
    fondo: "bg-purple-500/10",
  },
];

export default function PuntoDeVentaPage() {
  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">

        {/* TITULO Y RUTA DE ACCESO */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">
            Punto de Venta
          </h1>

          <p className="text-sm italic text-gray-400 mt-1">
            <Link
              href="/MainSeller"
              className="hover:text-[#d9a441] transition-colors"
            >
              Inicio
            </Link>{" "}
            &gt; Punto de Venta
          </p>
        </div>

        {/* MODULOS */}
        <section aria-label="Módulos de punto de venta">

          <h2 className="text-xl font-semibold mb-4">
            Acciones rápidas
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

            {modulosPuntoDeVenta.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`group rounded-xl border border-gray-800 border-l-4 bg-[#2a302b] p-5 min-h-48 flex flex-col items-center justify-center gap-3 text-center transition-all duration-200 hover:bg-[#39423b] motion-safe:hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a441] ${item.borde}`}
              >

                <div className={`rounded-xl p-3 ${item.fondo}`}>
                  <Image
                    src={item.imagen}
                    alt=""
                    width={48}
                    height={48}
                    className="object-contain transition-transform duration-200 motion-safe:group-hover:scale-110"
                  />
                </div>

                <span className={`text-base font-semibold leading-tight ${item.color}`}>
                  {item.titulo}
                </span>

                <span className="text-xs text-gray-400">
                  {item.descripcion}
                </span>

                {item.destacada && (
                  <span className="text-xs font-medium text-[#d9a441]">
                    Acción principal
                  </span>
                )}

              </Link>
            ))}

          </div>
        </section>
      </main>
    </div>
  );
}