"use client";

import { useState } from "react";

type Modulo = "sales" | "staff" | "clients" | "shipments";

const CONFIG = {
  sales: {
    titulo: "Ventas",
    columnas: ["Folio", "Fecha", "Vendedor", "Cliente", "Total", "Estado"],
    estados: ["Completada", "Pendiente", "Cancelada"]
  },
  staff: {
    titulo: "Personal",
    columnas: ["ID", "Nombre", "Correo", "Telefono", "Rol", "Estado"],
    estados: ["Activo", "Inactivo"]
  },
  clients: {
    titulo: "Clientes",
    columnas: ["ID", "Nombre", "Correo", "Telefono", "Estado"],
    estados: ["Activo", "Inactivo"]
  },
  shipments: {
    titulo: "Envios",
    columnas: ["Folio", "Cliente", "Destino", "Fecha", "Estado"],
    estados: ["Pendiente", "En transito", "Entregado", "Cancelado"]
  }
};

export default function ManagerModule({ modulo }: { modulo: Modulo }) {
  const config = CONFIG[modulo];

  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const usaFechas = modulo === "sales" || modulo === "shipments";

  const campo =
    "rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{config.titulo}</h1>
        <p className="mt-2 text-gray-400">
          Consulta y seguimiento de la sucursal
        </p>
      </div>

      <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/10 p-4 text-sm text-yellow-200">
        {modulo === "staff"
          ? "Pendiente de autorizacion del backend para consultar personal como gerente."
          : "Interfaz preparada. Pendiente de conexion con el servicio correspondiente de la API."}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <input
          className={campo}
          aria-label="Buscar registros"
          placeholder="Buscar registros..."
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />

        <select
          className={campo}
          aria-label="Estado"
          value={estado}
          onChange={e => setEstado(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {config.estados.map(e => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>

        {usaFechas && (
          <>
            <label className="text-sm text-gray-400">
              <span className="mb-2 block">Desde</span>
              <input
                className={campo}
                type="date"
                value={desde}
                max={hasta || undefined}
                onChange={e => setDesde(e.target.value)}
              />
            </label>

            <label className="text-sm text-gray-400">
              <span className="mb-2 block">Hasta</span>
              <input
                className={campo}
                type="date"
                value={hasta}
                min={desde || undefined}
                onChange={e => setHasta(e.target.value)}
              />
            </label>
          </>
        )}

        <button
          className="rounded-xl border border-gray-800 px-5 py-3 hover:bg-[#434d45]"
          onClick={() => {
            setBusqueda("");
            setEstado("");
            setDesde("");
            setHasta("");
          }}
        >
          Limpiar filtros
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#2a302b]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#39423b] text-xs font-medium text-gray-300">
            <tr>
              {config.columnas.map(c => (
                <th key={c} className="whitespace-nowrap py-3 px-6">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td
                colSpan={config.columnas.length}
                className="p-12 text-center text-gray-400"
              >
                Datos no disponibles hasta completar la integracion.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}