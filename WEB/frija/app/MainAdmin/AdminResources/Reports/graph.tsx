"use client";

import { useState } from "react";

export type DatoBarraVenta = {
  etiqueta: string;
  total: number;
};

export type VentaProducto = {
  id: number | string;
  nombre: string;
  ventasTotales: number;
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

export function GraficoSemanal({ datos = [] }: { datos?: DatoBarraVenta[] }) {
  const [barraHover, setBarraHover] = useState<number | null>(null);

  if (datos.length === 0) {
    return (
      <div className="h-48 flex flex-col justify-end">
        <div className="flex-1 flex items-center justify-center text-center text-xs text-gray-400 px-2">
          No hay ventas registradas esta semana.
        </div>
        <div className="h-[2px] w-full bg-[#d9a441]" />
      </div>
    );
  }

  const valorMaximo = Math.max(...datos.map((d) => d.total), 1);

  return (
    <div className="w-full">
      <div className="relative h-48 flex items-end justify-between gap-1.5 px-1 border-b-2 border-[#d9a441]">
        {datos.map((item, idx) => {
          const porcentajeAltura =
            item.total > 0 ? Math.max(Math.round((item.total / valorMaximo) * 100), 4) : 0;
          const estaEnHover = barraHover === idx;

          return (
            <div
              key={`${item.etiqueta}-${idx}`}
              onMouseEnter={() => setBarraHover(idx)}
              onMouseLeave={() => setBarraHover(null)}
              title={`${item.etiqueta}: ${moneda.format(item.total)}`}
              className="relative flex flex-col items-center justify-end h-full flex-1 group cursor-pointer"
            >
              <div
                className={`absolute px-2 py-0.5 rounded bg-[#2a302b] border border-[#d9a441] text-[11px] font-semibold text-[#f4cd78] whitespace-nowrap shadow-lg z-10 transition-opacity duration-150 ${
                  estaEnHover ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
                style={{ bottom: `calc(${porcentajeAltura}% + 4px)` }}
              >
                {moneda.format(item.total)}
              </div>

              <div
                style={{ height: `${porcentajeAltura}%` }}
                className="w-full max-w-6 bg-[#f7b538] group-hover:bg-[#ffd06b] rounded-t transition-all duration-500 ease-out"
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-1.5 px-1 pt-2">
        {datos.map((item, idx) => (
          <span
            key={`label-${item.etiqueta}-${idx}`}
            className={`flex-1 text-center text-[11px] transition-colors ${
              barraHover === idx ? "text-[#f7b538] font-medium" : "text-gray-300"
            }`}
          >
            {item.etiqueta.slice(0, 3)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TablaProductos({ productos = [] }: { productos?: VentaProducto[] }) {
  return (
    <section aria-label="Ventas por Productos">
      <h2 className="text-sm italic font-medium text-gray-200 mb-3">Ventas por Productos</h2>

      {productos.length === 0 ? (
        <p className="text-xs text-gray-400">No hay ventas por producto esta semana.</p>
      ) : (
        <table className="w-full table-fixed text-left border-collapse">
          <thead>
            <tr className="text-[11px] italic font-semibold text-gray-300 border-b border-white/10">
              <th className="pb-2 pr-2">Nombre</th>
              <th className="pb-2 w-16 text-right">Unidades</th>
            </tr>
          </thead>
          <tbody className="text-xs text-gray-300">
            {productos.map((prod) => (
              <tr key={prod.id} className="hover:text-[#f7b538] transition-colors">
                <td className="py-1.5 pr-2 truncate" title={prod.nombre}>
                  {prod.nombre}
                </td>
                <td className="py-1.5 text-right tabular-nums">
                  {prod.ventasTotales.toLocaleString("es-MX")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
