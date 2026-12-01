"use client";

export type ReporteProducto = {
  id: number | string;
  nombre: string;
  marca: string;
  categoria: string;
  presentacion: string;
  contenidoMl: number;
  precio: number;
  // ACTIVE, INACTIVE o DISCONTINUED
  estado: string;
  unidades: number;
  ingresos: number;
};

const ETIQUETA_ESTADO: Record<string, string> = {
  INACTIVE: "Inactivo",
  DISCONTINUED: "Descontinuado",
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
const entero = new Intl.NumberFormat("es-MX");

interface Props extends ReporteProducto {
  // Mayor ingreso de la lista visible, para dibujar la barra proporcional.
  maxIngresos: number;
}

export default function ReporteProductoBloque({
  id,
  nombre,
  marca,
  categoria,
  presentacion,
  contenidoMl,
  precio,
  estado,
  unidades,
  ingresos,
  maxIngresos,
}: Props) {
  const activo = estado === "ACTIVE";
  const porcentaje = maxIngresos > 0 ? (ingresos / maxIngresos) * 100 : 0;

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
        <div className="flex flex-col">
          <span className="text-sm font-medium text-gray-100">{nombre}</span>
          {!activo && (
            <span className="text-xs font-semibold text-red-500">
              {ETIQUETA_ESTADO[estado] ?? estado}
            </span>
          )}
        </div>
      </td>

      <td className="py-3.5 px-6 text-sm text-gray-300">{marca}</td>
      <td className="py-3.5 px-6 text-sm text-gray-300">{categoria}</td>
      <td className="py-3.5 px-6 text-sm text-gray-300">
        {presentacion} · {entero.format(contenidoMl)} ml
      </td>
      <td className="py-3.5 px-6 text-sm text-gray-300 tabular-nums text-right">
        {moneda.format(precio)}
      </td>
      <td
        className={`py-3.5 px-6 text-sm tabular-nums text-right ${
          unidades === 0 ? "text-gray-500" : "text-gray-100"
        }`}
      >
        {entero.format(unidades)}
      </td>

      {/* COLUMNA: Ingresos + barra proporcional */}
      <td className="py-3.5 px-6 text-right">
        <span
          className={`text-sm font-medium tabular-nums ${
            ingresos === 0 ? "text-gray-500" : "text-gray-100"
          }`}
        >
          {moneda.format(ingresos)}
        </span>
        <div
          className="mt-1.5 ml-auto h-1.5 w-28 rounded-full bg-white/10 overflow-hidden"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-[#D9A441]"
            style={{ width: `${porcentaje}%` }}
          />
        </div>
      </td>
    </tr>
  );
}