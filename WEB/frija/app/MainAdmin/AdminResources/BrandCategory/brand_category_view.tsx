"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ElementoBloque, { ElementoCatalogo } from "./brand_category_list";
import { clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  SesionExpirada,
} from "@/lib/api";

const BASE = "/MainAdmin/AdminResources/BrandCategory";

interface SeccionProps {
  titulo: string;
  singular: string;
  plural: string;
  hrefNuevo: string;
  lista: ElementoCatalogo[];
  filtrada: ElementoCatalogo[];
  busqueda: string;
  cargando: boolean;
  onEditar: (id: number | string) => void;
}

function Seccion({
  titulo,
  singular,
  plural,
  hrefNuevo,
  lista,
  filtrada,
  busqueda,
  cargando,
  onEditar,
}: SeccionProps) {
  return (
    <section
      aria-label={titulo}
      className="bg-[#2a302b] rounded-xl border border-gray-800 overflow-hidden"
    >
      <div className="bg-[#39423b] px-6 py-3 border-b border-gray-700 flex items-center justify-between">
        <h2 className="text-sm font-medium text-gray-200">{titulo}</h2>
        <Link
          href={hrefNuevo}
          className="text-xs font-medium text-gray-200 hover:text-[#d9a441] transition-colors"
        >
          + Agregar {singular}
        </Link>
      </div>

      <div>
        {cargando ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            Cargando {plural}...
          </p>
        ) : lista.length === 0 ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            No hay {plural} registradas en la base de datos.
          </p>
        ) : filtrada.length === 0 ? (
          <p className="py-8 px-6 text-center text-sm text-gray-400">
            No se encontraron {plural} con &quot;{busqueda}&quot;.
          </p>
        ) : (
          filtrada.map((item) => (
            <ElementoBloque key={item.id} {...item} onEditar={onEditar} />
          ))
        )}
      </div>
    </section>
  );
}

export default function MarcasCategoriasVista() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [marcas, setMarcas] = useState<ElementoCatalogo[]>([]);
  const [categorias, setCategorias] = useState<ElementoCatalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    Promise.all([
      apiGet<MarcaAPI[]>("/brands", token, controller.signal),
      apiGet<CategoriaAPI[]>("/categories", token, controller.signal),
    ])
      .then(([listaMarcas, listaCategorias]) => {
        setMarcas(
          listaMarcas.map((m) => ({
            id: m.brand_id,
            nombre: m.name,
            detalle: m.country_of_origin,
            activo: m.status === "ACTIVE",
          }))
        );
        setCategorias(
          listaCategorias.map((c) => ({
            id: c.category_id,
            nombre: c.name,
            detalle: c.description ?? "",
            activo: c.status === "ACTIVE",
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
            : "Ocurrió un error al cargar marcas y categorías."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  const texto = busqueda.toLowerCase();
  const coincide = (item: ElementoCatalogo) =>
    item.nombre.toLowerCase().includes(texto) ||
    item.detalle.toLowerCase().includes(texto);

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        {/* ENCABEZADO */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Marcas y Categorías
            </h1>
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
              &gt; Marcas y Categorías
            </p>
          </div>

          {/* BUSCADOR */}
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar en Marcas y Categorías"
            className="w-64 sm:w-80 bg-[#5b645c]/70 text-white placeholder:text-gray-300 placeholder:italic text-sm px-4 py-2 rounded-md border border-gray-700 focus:outline-none focus:border-[#d9a441] transition-colors"
          />
        </div>

        {error && (
          <p role="alert" className="mb-6 text-sm text-red-400">
            {error}
          </p>
        )}

        {/* DOS COLUMNAS: MARCAS Y CATEGORÍAS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <Seccion
            titulo="Marcas"
            singular="Marca"
            plural="marcas"
            hrefNuevo={`${BASE}/Brands/New`}
            lista={marcas}
            filtrada={marcas.filter(coincide)}
            busqueda={busqueda}
            cargando={cargando}
            onEditar={(id) => router.push(`${BASE}/Brands/${id}`)}
          />

          <Seccion
            titulo="Categorías"
            singular="Categoría"
            plural="categorías"
            hrefNuevo={`${BASE}/Categories/New`}
            lista={categorias}
            filtrada={categorias.filter(coincide)}
            busqueda={busqueda}
            cargando={cargando}
            onEditar={(id) => router.push(`${BASE}/Categories/${id}`)}
          />
        </div>
      </main>
    </div>
  );
}
