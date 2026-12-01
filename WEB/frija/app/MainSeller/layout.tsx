"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import SessionHeader from "../components/SessionHeader";
import LogoutButton from "../components/LogoutButton";
import RoleGuard from "../components/RoleGuard";

// Ajusta estos campos a lo que devuelve tu endpoint GET /products.
interface Producto {
  id: number;
  name: string;
  description?: string | null;
  price?: number | string | null;
  brand?: string | null;
  category?: string | null;
  unit?: string | null;
}

// La imagen vive en public/<nombre_producto>.png
const imagenDe = (producto: Producto) =>
  `/${encodeURIComponent(producto.name)}.png`;

const formatoMoneda = (valor: number | string) =>
  Number(valor).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

function ImagenProducto({
  producto,
  className,
}: {
  producto: Producto;
  className?: string;
}) {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <div
        className={`flex items-center justify-center text-xs text-gray-500 ${className ?? ""}`}
      >
        Sin imagen
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imagenDe(producto)}
      alt={producto.name}
      onError={() => setFallo(true)}
      className={`object-contain ${className ?? ""}`}
    />
  );
}

function Detalle({ etiqueta, valor }: { etiqueta: string; valor?: string | null }) {
  if (!valor) return null;
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-gray-400">{etiqueta}</dt>
      <dd className="text-sm text-gray-100 mt-0.5">{valor}</dd>
    </div>
  );
}

export default function CatalogoClientePage() {
  const router = useRouter();

  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState("");
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/products`, {
      headers: authHeaders(token),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (respuesta) => {
        if (respuesta.status === 401) {
          clearSession();
          router.replace("/");
          return;
        }

        const resultado = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok || !Array.isArray(resultado.data)) {
          throw new Error(resultado.error || "No se pudieron cargar los productos.");
        }

        setProductos(resultado.data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "No se pudieron cargar los productos."
        );
      });

    return () => controller.abort();
  }, [router]);

  // Cerrar el detalle con Escape.
  useEffect(() => {
    if (!seleccionado) return;
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSeleccionado(null);
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [seleccionado]);

  return (
    // Solo el rol CLIENT puede abrir este panel.
    <RoleGuard roles={["CLIENT"]}>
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
          group fixed left-0 top-0 z-50
          hidden lg:flex
          h-screen w-20 flex-col
          overflow-hidden
          border-r border-white/10
          bg-[#0a0a0c]/90
          px-3 py-8
          shadow-2xl backdrop-blur-xl
          transition-[width] duration-300 ease-in-out
          hover:w-64 focus-within:w-64
          motion-reduce:transition-none
        "
      >
        {/* INFORMACIÓN DE SESIÓN */}
        <div className="mb-10 flex min-h-10 items-center justify-center whitespace-nowrap px-2 group-hover:justify-start group-focus-within:justify-start">
          <div className="overflow-hidden opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
            <Suspense
              fallback={
                <span className="text-xs text-gray-500">Cargando sesión...</span>
              }
            >
              <SessionHeader />
            </Suspense>
          </div>
        </div>

        {/* NAVEGACIÓN */}
        <nav className="flex flex-col gap-3">
          <Link
            href="/MainClient"
            title="Catálogo"
            className="flex h-12 min-w-[224px] items-center gap-4 rounded-xl px-4 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a441]"
          >
            <span className="flex w-5 shrink-0 justify-center text-xl">⌂</span>
            <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
              Catálogo
            </span>
          </Link>

          {/* CERRAR SESIÓN */}
          <div className="flex h-12 min-w-[224px] items-center gap-4 rounded-xl px-4 text-sm font-medium text-red-400/80 transition-colors hover:bg-red-500/10 hover:text-red-400">
            <span aria-hidden className="flex w-5 shrink-0 justify-center text-xl">
              ↪
            </span>
            <div className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
              <LogoutButton />
            </div>
          </div>
        </nav>

        {/* LOGO INFERIOR */}
        <div className="mt-auto flex min-h-16 items-center justify-center border-t border-white/10 pt-5" />
      </aside>

      {/* BARRA SUPERIOR PARA TABLET Y TELÉFONO */}
      <header
        className="
          fixed left-0 top-0 z-50
          flex w-full items-center justify-between
          border-b border-white/10
          bg-[#0a0a0c]/95
          px-4 py-3
          shadow-xl backdrop-blur-xl
          lg:hidden
        "
      >
        {/* NAVEGACIÓN */}
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/MainClient"
            title="Catálogo"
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

      {/* CONTENIDO PRINCIPAL */}
      <main className="min-h-screen pl-0 pt-16 lg:pl-20 lg:pt-0 text-white font-sans">
        <div className="p-8 max-w-7xl mx-auto w-full">
          {/* TÍTULO Y RUTA DE ACCESO */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight">Catálogo de Productos</h1>

            <p className="text-sm italic text-gray-400 mt-1">
              <Link href="/MainClient" className="hover:text-[#d9a441] transition-colors">
                Inicio
              </Link>{" "}
              &gt; Catálogo
            </p>
          </div>

          {error ? (
            <p className="text-sm text-red-400">{error}</p>
          ) : !productos ? (
            <p className="text-sm text-gray-400">Cargando productos...</p>
          ) : productos.length === 0 ? (
            <p className="text-sm text-gray-400">No hay productos disponibles.</p>
          ) : (
            <section
              aria-label="Productos"
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
            >
              {productos.map((producto) => (
                <button
                  key={producto.id}
                  type="button"
                  onClick={() => setSeleccionado(producto)}
                  className="group bg-[#2a302b] border border-gray-800 rounded-xl p-4 h-52 flex flex-col items-center justify-between text-center text-gray-200 transition-colors hover:bg-[#d9a441] hover:border-[#d9a441] hover:text-[#120f0d] cursor-pointer"
                >
                  <ImagenProducto
                    producto={producto}
                    className="w-full h-32 transition-transform duration-300 ease-in-out group-hover:scale-105"
                  />

                  <span className="text-sm font-medium leading-tight">
                    {producto.name}
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>
      </main>

      {/* DETALLE DEL PRODUCTO */}
      {seleccionado && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSeleccionado(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalles de ${seleccionado.name}`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-[#2a302b] border border-gray-800 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6 text-white"
          >
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => setSeleccionado(null)}
              className="absolute top-3 right-4 text-2xl leading-none text-gray-400 hover:text-[#d9a441] transition-colors cursor-pointer"
            >
              &times;
            </button>

            <div className="sm:w-2/5 bg-[#202521] rounded-xl p-4 flex items-center justify-center">
              <ImagenProducto producto={seleccionado} className="w-full h-48" />
            </div>

            <div className="flex-1 flex flex-col gap-4">
              <h2 className="text-2xl font-bold tracking-tight pr-6">
                {seleccionado.name}
              </h2>

              {seleccionado.price != null && seleccionado.price !== "" && (
                <p className="text-xl font-semibold text-[#d9a441]">
                  {formatoMoneda(seleccionado.price)}
                </p>
              )}

              {seleccionado.description && (
                <p className="text-sm text-gray-300 leading-relaxed">
                  {seleccionado.description}
                </p>
              )}

              <dl className="grid grid-cols-2 gap-4 mt-auto">
                <Detalle etiqueta="Marca" valor={seleccionado.brand} />
                <Detalle etiqueta="Categoría" valor={seleccionado.category} />
                <Detalle etiqueta="Unidad" valor={seleccionado.unit} />
              </dl>
            </div>
          </div>
        </div>
      )}
    </RoleGuard>
  );
}
