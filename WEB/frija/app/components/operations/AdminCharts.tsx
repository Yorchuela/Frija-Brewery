"use client";

import type { SucursalAPI } from "@/lib/api";

interface AdminChartsProps {
  inventario: {
    branch_id?: number;
    stock: number;
    minimum_stock: number;
  }[] | null;

  sucursales: SucursalAPI[] | null;

  importaciones: {
    status: string;
  }[] | null;
}

function numero(valor: unknown): number | null {
  if (valor == null || String(valor).trim() === "") return null;

  const n = Number(valor);

  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

const formato = new Intl.NumberFormat("es-MX");

const tarjeta =
  "frija-admin-enter rounded-xl border border-gray-800 bg-[#2a302b] p-5";

function Barras({
  datos
}: {
  datos: { nombre: string; valor: number; color: string }[];
}) {
  const maximo = Math.max(1, ...datos.map(d => d.valor));

  return (
    <div className="space-y-4">
      {datos.map((d, i) => (
        <div key={d.nombre}>
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <span className="text-gray-300">{d.nombre}</span>
            <span className="font-bold" style={{ color: d.color }}>
              {formato.format(d.valor)}
            </span>
          </div>

          <div className="h-3 overflow-hidden rounded-full bg-[#202622]">
            <div
              className="frija-admin-bar h-full rounded-full"
              style={{
                backgroundColor: d.color,
                width: `${d.valor / maximo * 100}%`,
                animationDelay: `${i * 100}ms`
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminCharts({
  inventario,
  sucursales,
  importaciones
}: AdminChartsProps) {

  const registros = (inventario ?? []).map(i => ({
    sucursal: numero(i.branch_id),
    stock: numero(i.stock),
    minimo: numero(i.minimum_stock)
  }));

  const disponibles = registros.filter(i =>
    i.stock !== null &&
    i.minimo !== null &&
    i.stock > i.minimo
  ).length;

  const bajos = registros.filter(i =>
    i.stock !== null &&
    i.minimo !== null &&
    i.stock > 0 &&
    i.stock <= i.minimo
  ).length;

  const agotados = registros.filter(i =>
    i.stock === 0
  ).length;

  const desconocidos =
    registros.length - disponibles - bajos - agotados;

  const estados = [
    { nombre: "Disponible", valor: disponibles, color: "#86c9a1" },
    { nombre: "Stock bajo", valor: bajos, color: "#d9a441" },
    { nombre: "Agotado", valor: agotados, color: "#f87171" },
    { nombre: "Sin datos", valor: desconocidos, color: "#9ca3af" }
  ];

  const total = registros.length;

  const circunferencia = 2 * Math.PI * 52;

  const totales = new Map<number, number>();

  registros.forEach(i => {
    if (i.sucursal === null || i.sucursal <= 0 || i.stock === null) {
      return;
    }

    totales.set(
      i.sucursal,
      (totales.get(i.sucursal) ?? 0) + i.stock
    );
  });

  const nombres = new Map(
    (sucursales ?? []).map(s => [
      Number(s.branch_id),
      s.name
    ])
  );

  const barrasSucursales = Array.from(totales.entries())
    .map(([id, valor]) => ({
      nombre: `${nombres.get(id) ?? "Sucursal"} (#${id})`,
      valor,
      color: "#d9a441"
    }))
    .sort((a, b) => b.valor - a.valor);

  const estadosImportacion = [
    { nombre: "Pendientes", estado: "PENDING", color: "#d9a441" },
    { nombre: "En transito", estado: "IN_TRANSIT", color: "#93c5fd" },
    { nombre: "Recibidas", estado: "RECEIVED", color: "#86c9a1" },
    { nombre: "Canceladas", estado: "CANCELLED", color: "#f87171" }
  ];

  const barrasImportaciones = estadosImportacion.map(e => ({
    nombre: e.nombre,
    valor: (importaciones ?? []).filter(i => i.status === e.estado).length,
    color: e.color
  }));

  const otros = (importaciones ?? []).filter(i =>
    !estadosImportacion.some(e => e.estado === i.status)
  ).length;

  if (otros > 0) {
    barrasImportaciones.push({
      nombre: "Otros estados",
      valor: otros,
      color: "#9ca3af"
    });
  }

  return (
    <section className="mt-8 space-y-4">

      <style>{`
        @keyframes frijaAdminEnter {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes frijaAdminGrow {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }

        @keyframes frijaAdminRing {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }

        .frija-admin-enter {
          animation: frijaAdminEnter 0.7s ease-out both;
        }

        .frija-admin-bar {
          transform-origin: left;
          animation: frijaAdminGrow 1.3s ease-out both;
        }

        .frija-admin-ring {
          transform-origin: center;
          animation: frijaAdminRing 1s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .frija-admin-enter,
          .frija-admin-bar,
          .frija-admin-ring {
            animation: none !important;
          }
        }
      `}</style>

      <div>
        <h2 className="text-xl font-semibold">
          Panorama general de operaciones
        </h2>

        <p className="mt-1 text-sm text-gray-400">
          Resumen de los registros consultados
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">

        <article className={tarjeta}>
          <h3 className="mb-1 font-semibold text-[#d9a441]">
            Existencias por sucursal
          </h3>

          <p className="mb-5 text-xs text-gray-400">
            Unidades registradas
          </p>

          {inventario === null ? (
            <p className="text-sm text-gray-400">
              No se pudo consultar el inventario.
            </p>
          ) : barrasSucursales.length === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros validos por sucursal.
            </p>
          ) : (
            <Barras datos={barrasSucursales} />
          )}

          {registros.some(i =>
            i.stock === null ||
            i.sucursal === null ||
            i.sucursal <= 0
          ) && (
            <p className="mt-4 text-xs text-yellow-300">
              Totales parciales: existen registros incompletos.
            </p>
          )}
        </article>

        <article className={tarjeta}>
          <h3 className="mb-1 font-semibold text-[#d9a441]">
            Estado del inventario
          </h3>

          <p className="mb-4 text-xs text-gray-400">
            Registros de todas las sucursales consultadas
          </p>

          {inventario === null ? (
            <p className="text-sm text-gray-400">
              Inventario no disponible.
            </p>
          ) : total === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros de inventario.
            </p>
          ) : (
            <>
              <svg
                viewBox="0 0 140 140"
                className="frija-admin-ring mx-auto mb-4 w-36"
                role="img"
                aria-label="Distribucion general del inventario"
              >
                <g transform="rotate(-90 70 70)">
                  {estados.map((e, index) => {
                    const anterior = estados
                      .slice(0, index)
                      .reduce((s, d) => s + d.valor, 0);

                    return e.valor > 0 ? (
                      <circle
                        key={e.nombre}
                        cx="70"
                        cy="70"
                        r="52"
                        fill="none"
                        stroke={e.color}
                        strokeWidth="18"
                        strokeDasharray={`${e.valor / total * circunferencia} ${circunferencia}`}
                        strokeDashoffset={-anterior / total * circunferencia}
                      />
                    ) : null;
                  })}
                </g>

                <text
                  x="70"
                  y="69"
                  textAnchor="middle"
                  fill="white"
                  fontSize="25"
                  fontWeight="bold"
                >
                  {formato.format(total)}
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

              <div className="space-y-3">
                {estados.map(e => (
                  <div
                    key={e.nombre}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="flex items-center gap-2 text-gray-300">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: e.color }}
                      />
                      {e.nombre}
                    </span>

                    <span className="font-semibold">
                      {formato.format(e.valor)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </article>

        <article className={tarjeta}>
          <h3 className="mb-1 font-semibold text-[#d9a441]">
            Estado de importaciones
          </h3>

          <p className="mb-5 text-xs text-gray-400">
            Distribucion por estado operativo
          </p>

          {importaciones === null ? (
            <p className="text-sm text-gray-400">
              No se pudieron consultar las importaciones.
            </p>
          ) : (
            <>
              <p className="mb-5 text-3xl font-bold text-[#d9a441]">
                {formato.format(importaciones.length)}
                <span className="ml-2 text-xs font-normal text-gray-400">
                  Registros
                </span>
              </p>

              <Barras datos={barrasImportaciones} />
            </>
          )}
        </article>

      </div>
    </section>
  );
}