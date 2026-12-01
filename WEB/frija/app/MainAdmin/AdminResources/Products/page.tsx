"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProductoBloque, { Producto } from "./products_list";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  ProductoAPI,
  SesionExpirada,
} from "@/lib/api";

export default function TablaProductos() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    // Productos más marcas y categorías para mostrar nombres en vez de ids.
    Promise.all([
      apiGet<ProductoAPI[]>("/products", token, controller.signal),
      apiGet<MarcaAPI[]>("/brands", token, controller.signal),
      apiGet<CategoriaAPI[]>("/categories", token, controller.signal),
    ])
      .then(([lista, marcas, categorias]) => {
        const nombreMarca = new Map(marcas.map((m) => [m.brand_id, m.name]));
        const nombreCategoria = new Map(
          categorias.map((c) => [c.category_id, c.name])
        );

        setProductos(
          lista.map((p) => ({
            id: p.product_id,
            nombre: p.name,
            marca: nombreMarca.get(p.brand_id) ?? `Marca #${p.brand_id}`,
            categoria:
              nombreCategoria.get(p.category_id) ?? `Categoría #${p.category_id}`,
            presentacion: p.presentation,
            contenidoMl: p.content_ml,
            alcohol: p.alcohol_content,
            precio: p.sale_price,
            imagen: p.image_url || null,
            estado: p.status,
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
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los productos."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  const texto = busqueda.toLowerCase();
  const productosFiltrados = productos.filter(
    (p) =>
      p.nombre.toLowerCase().includes(texto) ||
      p.marca.toLowerCase().includes(texto) ||
      p.categoria.toLowerCase().includes(texto) ||
      p.presentacion.toLowerCase().includes(texto)
  );

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO: Título + Breadcrumb a la izquierda, Buscador + Botón a la derecha */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Productos</h1>
            <p className="text-sm italic text-gray-400 mt-1">
              <Link
                href="/MainAdmin"
                className="hover:text-[#d9a441] transition-colors"
              >
                Inicio
              </Link>{" "}
              &gt;{" "}
              <Link
                href="/MainAdmin/AdminResources"
                className="hover:text-[#d9a441] transition-colors"
              >
                Administración
              </Link>{" "}
              &gt; Productos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto, marca o categoría"
              className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
            />

            <Link
              href="/MainAdmin/AdminResources/Products/New"
              className="bg-[#39423b] hover:bg-[#d9a441] text-gray-200 hover:text-[#120f0d] border border-gray-700 hover:border-[#d9a441] text-sm font-medium px-4 py-2 rounded-md transition-colors cursor-pointer"
            >
              + Agregar Producto
            </Link>
          </div>
        </div>

        {/* TABLA DE PRODUCTOS */}
        <div className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#39423b] border-b border-gray-700 text-xs font-medium text-gray-300">
                  <th className="py-3 px-6">Producto</th>
                  <th className="py-3 px-6">Marca</th>
                  <th className="py-3 px-6">Categoría</th>
                  <th className="py-3 px-6">Presentación</th>
                  <th className="py-3 px-6">Alcohol</th>
                  <th className="py-3 px-6 text-right">Precio</th>
                  <th className="py-3 px-6">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-sm text-gray-400">
                      Cargando productos...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-sm text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : productos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-sm text-gray-400">
                      No hay productos registrados en la base de datos.
                    </td>
                  </tr>
                ) : productosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-sm text-gray-400">
                      No se encontraron productos con &quot;{busqueda}&quot;.
                    </td>
                  </tr>
                ) : (
                  productosFiltrados.map((p) => (
                    <ProductoBloque
                      key={p.id}
                      {...p}
                      onModificar={(id) =>
                        router.push(`/MainAdmin/AdminResources/Products/${id}`)
                      }
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
