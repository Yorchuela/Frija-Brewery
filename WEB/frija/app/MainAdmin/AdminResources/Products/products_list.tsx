"use client";

import { useState } from "react";

export type Producto = {
  id: number | string;
  nombre: string;
  marca: string;
  categoria: string;
  presentacion: string;
  contenidoMl: number;
  alcohol: string;
  precio: string;
  // URL externa de la imagen, o null
  imagen?: string | null;
  // ACTIVE, INACTIVE o DISCONTINUED
  estado: string;
};

/** Miniatura del producto; sin imagen (o si no carga) muestra un recuadro vacío. */
function Miniatura({ url, nombre }: { url?: string | null; nombre: string }) {
  const [rota, setRota] = useState(false);

  return (
    <div className="w-10 h-10 shrink-0 rounded-lg bg-[#202521] border border-gray-700 flex items-center justify-center overflow-hidden">
      {url && !rota ? (
        // Imagen de cualquier dominio: <img> en vez de next/image
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={nombre}
          loading="lazy"
          onError={() => setRota(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-base" aria-hidden>
          🍺
        </span>
      )}
    </div>
  );
}

const ETIQUETA_ESTADO: Record<string, string> = {
  INACTIVE: "Inactivo",
  DISCONTINUED: "Descontinuado",
};

const formatoPrecio = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

interface ProductoBloqueProps extends Producto {
  onModificar?: (id: number | string) => void;
}

export default function ProductoBloque({
  id,
  nombre,
  marca,
  categoria,
  presentacion,
  contenidoMl,
  alcohol,
  precio,
  imagen,
  estado,
  onModificar,
}: ProductoBloqueProps) {
  const activo = estado === "ACTIVE";

  return (
    <tr
      data-producto-id={id}
      className={`border-b border-gray-800/80 transition-colors ${
        activo
          ? "bg-[#323933] hover:bg-[#3a423b]"
          : "bg-[#432c2d] hover:bg-[#4e3435]"
      }`}
    >
      {/* COLUMNA: Producto + Estado */}
      <td className="py-3.5 px-6">
        <div className="flex items-center gap-3">
          <Miniatura url={imagen} nombre={nombre} />
          <div className="flex flex-col">
            <span className="text-sm font-medium text-gray-100">{nombre}</span>
            {!activo && (
              <span className="text-xs font-semibold text-red-500">
                {ETIQUETA_ESTADO[estado] ?? estado}
              </span>
            )}
          </div>
        </div>
      </td>

      <td className="py-3.5 px-6 text-sm text-gray-300">{marca}</td>
      <td className="py-3.5 px-6 text-sm text-gray-300">{categoria}</td>
      <td className="py-3.5 px-6 text-sm text-gray-300">
        {presentacion} · {contenidoMl} ml
      </td>
      <td className="py-3.5 px-6 text-sm text-gray-300 tabular-nums">{alcohol}%</td>
      <td className="py-3.5 px-6 text-sm text-gray-100 tabular-nums text-right">
        {formatoPrecio.format(Number(precio))}
      </td>

      {/* COLUMNA: Acciones */}
      <td className="py-3.5 px-6">
        <button
          type="button"
          onClick={() => onModificar?.(id)}
          className="inline-flex items-center gap-2 text-sm text-gray-300 hover:text-[#d9a441] transition-colors cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            className="w-4 h-4"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
            />
          </svg>
          <span>Modificar</span>
        </button>
      </td>
    </tr>
  );
}
