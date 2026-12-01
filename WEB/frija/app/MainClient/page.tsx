"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  ProductoAPI,
  SesionExpirada,
} from "@/lib/api";
import SessionHeader from "../components/SessionHeader";
import LogoutButton from "../components/LogoutButton";

// GET /products ahora también devuelve la URL de la imagen guardada en la base.
// Cuando agregues `image_url` a ProductoAPI en "@/lib/api", puedes quitar esto.
type ProductoConImagen = ProductoAPI & { image_url?: string | null };

// Producto listo para mostrar. GET /products devuelve otros nombres
// (product_id, sale_price, brand_id, category_id...): se traducen al cargar,
// y la marca y la categoría ya van con su nombre en vez del id.
interface Producto {
  id: number;
  name: string;
  price: string;
  brand: string;
  category: string;
  presentation: string;
  contentMl: number;
  alcohol: string;
  // URL de la imagen que viene de la base de datos (puede no tener).
  imagenUrl: string | null;
}

// Respaldo: la imagen local vive en public/<nombre_producto>.png
const imagenLocal = (producto: Producto) =>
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
  // Cuántas fuentes han fallado: primero la URL de la base, luego la local.
  const [fallos, setFallos] = useState(0);

  const fuentes = [producto.imagenUrl, imagenLocal(producto)].filter(
    (f): f is string => Boolean(f)
  );

  if (fallos >= fuentes.length) {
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
      key={fuentes[fallos]}
      src={fuentes[fallos]}
      alt={producto.name}
      onError={() => setFallos((f) => f + 1)}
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
    const { signal } = controller;

    // Productos más marcas y categorías para mostrar nombres en vez de ids.
    Promise.all([
      apiGet<ProductoConImagen[]>("/products", token, signal),
      apiGet<MarcaAPI[]>("/brands", token, signal),
      apiGet<CategoriaAPI[]>("/categories", token, signal),
    ])
      .then(([lista, marcas, categorias]) => {
        const nombreMarca = new Map(marcas.map((m) => [m.brand_id, m.name]));
        const nombreCategoria = new Map(
          categorias.map((c) => [c.category_id, c.name])
        );

        setProductos(
          lista
            // El cliente solo ve lo que está a la venta.
            .filter((p) => p.status === "ACTIVE")
            .map((p) => ({
              id: p.product_id,
              name: p.name,
              price: p.sale_price,
              brand: nombreMarca.get(p.brand_id) ?? "",
              category: nombreCategoria.get(p.category_id) ?? "",
              presentation: p.presentation,
              contentMl: p.content_ml,
              alcohol: p.alcohol_content,
              imagenUrl: p.image_url?.trim() || null,
            }))
        );
      })
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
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
    <div className="min-h-screen text-white flex flex-col font-sans">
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

      <main className="flex-1 p-4 sm:p-8 pt-24 sm:pt-24 max-w-7xl mx-auto w-full">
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

        {productos !== null && !error && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-gray-800 border-l-4 border-l-[#d9a441] bg-[#2a302b] p-4">
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
              className="text-[#d9a441]"
            >
              <path d="M12 3 3 7.5 12 12 21 7.5 12 3ZM3 7.5V17L12 21 21 17V7.5M12 12V21" />
            </svg>

            <span className="text-sm text-gray-300">
              Productos del catálogo:
              <strong className="ml-2 text-lg text-[#d9a441]">
                {productos.length}
              </strong>
            </span>
          </div>
        )}

        {error ? (
          <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>
        ) : !productos ? (
          <p role="status" className="rounded-xl border border-gray-800 bg-[#2a302b] p-5 text-sm text-gray-400">Cargando productos...</p>
        ) : productos.length === 0 ? (
          <p className="text-sm text-gray-400">No hay productos disponibles.</p>
        ) : (
          <section
            aria-label="Productos"
            className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
          >
            {productos.map((producto) => (
              <button
                key={producto.id}
                type="button"
                onClick={() => setSeleccionado(producto)}
                className="group bg-[#2a302b] border border-gray-800 border-t-4 border-t-[#d9a441] rounded-xl p-4 min-h-72 flex flex-col items-center gap-3 text-center text-gray-200 transition-all duration-200 hover:bg-[#39423b] motion-safe:hover:-translate-y-1 hover:shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a441]"
              >
                <div className="w-full rounded-lg bg-[#202521] p-3">
                  <ImagenProducto
                    producto={producto}
                    className="w-full h-32 transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                </div>

                <span className="text-xs text-gray-400">
                  {[producto.brand, producto.category].filter(Boolean).join(" · ") || "Producto"}
                </span>

                <span className="text-sm font-semibold leading-tight break-words">
                  {producto.name}
                </span>

                <span className="text-xl font-bold text-[#d9a441] tabular-nums">
                  {formatoMoneda(producto.price)}
                </span>

                <span className="mt-auto flex w-full items-center justify-center gap-2 border-t border-gray-700 pt-3 text-xs font-medium text-[#d9a441]">
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  Ver detalles
                </span>
              </button>
            ))}
          </section>
        )}
      </main>

      {/* DETALLE DEL PRODUCTO */}
      {seleccionado && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSeleccionado(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalles de ${seleccionado.name}`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#2a302b] border border-gray-800 border-t-4 border-t-[#d9a441] rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6"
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
              <ImagenProducto
                producto={seleccionado}
                className="w-full h-48"
              />
            </div>

            <div className="flex-1 flex flex-col gap-4">
              <h2 className="text-2xl font-bold tracking-tight pr-6">
                {seleccionado.name}
              </h2>

              <p className="text-xl font-semibold text-[#d9a441] tabular-nums">
                {formatoMoneda(seleccionado.price)}
              </p>

              <dl className="grid grid-cols-2 gap-4 mt-auto">
                <Detalle etiqueta="Marca" valor={seleccionado.brand} />
                <Detalle etiqueta="Categoría" valor={seleccionado.category} />
                <Detalle
                  etiqueta="Presentación"
                  valor={`${seleccionado.presentation} · ${seleccionado.contentMl} ml`}
                />
                <Detalle
                  etiqueta="Alcohol"
                  valor={`${seleccionado.alcohol}% vol.`}
                />
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
