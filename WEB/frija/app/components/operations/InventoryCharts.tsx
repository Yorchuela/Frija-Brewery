"use client";

import { useId } from "react";
import type { ProductoAPI, InventarioAPI } from "@/lib/api";

interface InventoryChartsProps {
  productos: ProductoAPI[];
  inventario: InventarioAPI[];
}

function validStock(value: unknown): number | null {
  if (value == null || String(value).trim() === "") return null;

  const number = Number(value);

  return Number.isSafeInteger(number) && number >= 0
    ? number
    : null;
}

export default function InventoryCharts({
  productos,
  inventario
}: InventoryChartsProps) {
  const maskId = useId();
  const format = new Intl.NumberFormat("es-MX");

  const records = inventario.map(item => ({
    id: item.inventory_id,
    productId: Number(item.product_id),
    stock: validStock(item.stock),
    minimum: validStock(item.minimum_stock)
  }));

  const available = records.filter(item =>
    item.stock !== null &&
    item.minimum !== null &&
    item.stock > item.minimum
  ).length;

  const low = records.filter(item =>
    item.stock !== null &&
    item.minimum !== null &&
    item.stock > 0 &&
    item.stock <= item.minimum
  ).length;

  const empty = records.filter(item =>
    item.stock === 0
  ).length;

  const unknown = records.length - available - low - empty;

  const total = records.length;

  const segments = [
    { name: "Disponible", value: available, color: "#86c9a1" },
    { name: "Stock bajo", value: low, color: "#d9a441" },
    { name: "Agotado", value: empty, color: "#f87171" },
    { name: "Sin datos", value: unknown, color: "#9ca3af" }
  ];

  const circumference = 2 * Math.PI * 52;

  const names = new Map(
    productos.map(item => [
      Number(item.product_id),
      item.name
    ])
  );

  const top = records
    .filter(item => item.stock !== null && item.stock > 0)
    .sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0))
    .slice(0, 5);

  const maximum = Math.max(
    1,
    ...top.map(item => item.stock ?? 0)
  );

  return (
    <div className="grid gap-4 xl:grid-cols-2">

      <style>{`
        @keyframes frijaRingReveal {
          from { stroke-dashoffset: ${circumference}; }
          to { stroke-dashoffset: 0; }
        }

        @keyframes frijaBarGrow {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }

        @keyframes frijaChartEnter {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .frija-ring-reveal {
          animation: frijaRingReveal 1.5s ease-out both;
        }

        .frija-chart-bar {
          transform-origin: left;
          animation: frijaBarGrow 1.2s ease-out both;
        }

        .frija-chart-enter {
          animation: frijaChartEnter 0.6s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .frija-ring-reveal,
          .frija-chart-bar,
          .frija-chart-enter {
            animation: none !important;
          }
        }
      `}</style>

      <article className="frija-chart-enter rounded-xl border border-gray-800 bg-[#2a302b] p-5">

        <div className="mb-5">
          <h3 className="text-lg font-semibold text-[#d9a441]">
            Distribuci&oacute;n de existencias
          </h3>

          <p className="mt-1 text-sm text-gray-400">
            Estado actual del inventario de la sucursal
          </p>
        </div>

        {total === 0 ? (
          <p className="py-12 text-center text-gray-400">
            No hay registros de inventario.
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-6">

            <svg
              viewBox="0 0 140 140"
              className="w-44 shrink-0"
              role="img"
              aria-label="Distribucion de existencias"
            >
              <defs>
                <mask id={maskId}>
                  <circle
                    cx="70"
                    cy="70"
                    r="52"
                    fill="none"
                    stroke="white"
                    strokeWidth="22"
                    strokeDasharray={circumference}
                    className="frija-ring-reveal"
                    transform="rotate(-90 70 70)"
                  />
                </mask>
              </defs>

              <circle
                cx="70"
                cy="70"
                r="52"
                fill="none"
                stroke="#39423b"
                strokeWidth="18"
              />

              <g
                mask={`url(#${maskId})`}
                transform="rotate(-90 70 70)"
              >
                {segments.map((segment, index) => {
                  const previous = segments
                    .slice(0, index)
                    .reduce((sum, item) => sum + item.value, 0);

                  const length =
                    segment.value / total * circumference;

                  return segment.value > 0 ? (
                    <circle
                      key={segment.name}
                      cx="70"
                      cy="70"
                      r="52"
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="18"
                      strokeDasharray={`${length} ${circumference}`}
                      strokeDashoffset={
                        -(previous / total * circumference)
                      }
                    />
                  ) : null;
                })}
              </g>

              <text
                x="70"
                y="69"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="25"
                fontWeight="bold"
              >
                {format.format(total)}
              </text>

              <text
                x="70"
                y="85"
                textAnchor="middle"
                fill="#9ca3af"
                fontSize="10"
              >
                Registros
              </text>
            </svg>

            <div className="min-w-36 flex-1 space-y-4">
              {segments.map(segment => (
                <div
                  key={segment.name}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex items-center gap-2 text-gray-300">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: segment.color }}
                    />
                    {segment.name}
                  </span>

                  <span className="font-semibold text-white">
                    {format.format(segment.value)}
                    <span className="ml-2 text-xs text-gray-400">
                      {Math.round(segment.value / total * 100)}%
                    </span>
                  </span>
                </div>
              ))}
            </div>

          </div>
        )}
      </article>

      <article className="frija-chart-enter rounded-xl border border-gray-800 bg-[#2a302b] p-5">

        <div className="mb-6">
          <h3 className="text-lg font-semibold text-[#d9a441]">
            Productos con mayores existencias
          </h3>

          <p className="mt-1 text-sm text-gray-400">
            Top 5 por unidades disponibles
          </p>
        </div>

        {top.length === 0 ? (
          <p className="py-12 text-center text-gray-400">
            No hay existencias positivas para mostrar.
          </p>
        ) : (
          <div className="space-y-5">
            {top.map((item, index) => (
              <div key={item.id}>

                <div className="mb-2 flex items-center justify-between gap-3 text-sm">

                  <span className="text-gray-200">
                    {names.get(item.productId) ??
                      `Producto #${item.productId}`}
                  </span>

                  <span className="shrink-0 font-bold text-[#d9a441]">
                    {format.format(item.stock ?? 0)} uds.
                  </span>

                </div>

                <div className="h-3 overflow-hidden rounded-full bg-[#202622]">

                  <div
                    className="frija-chart-bar h-full rounded-full bg-gradient-to-r from-[#9c7428] to-[#d9a441]"
                    style={{
                      width: `${(item.stock ?? 0) / maximum * 100}%`,
                      animationDelay: `${index * 100}ms`
                    }}
                  />

                </div>
              </div>
            ))}
          </div>
        )}

        {records.some(item => item.stock === null) && (
          <p className="mt-4 text-xs text-gray-400">
            Se excluyen registros sin existencias validas.
          </p>
        )}

      </article>

    </div>
  );
}