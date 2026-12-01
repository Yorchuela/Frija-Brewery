"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import AdminCharts from "../components/operations/AdminCharts";
import { clearSession, getToken } from "@/lib/auth";
import { apiGet, esCancelacion, SesionExpirada, SucursalAPI } from "@/lib/api";
import BloqueActividad, { Actividad } from "./actividad_bloque";

// Campos de cada endpoint que usa el inicio
interface VentaAPI {
  sale_id: number;
  sale_date: string; // ISO 8601 en UTC
  branch_name: string;
  customer_name: string | null;
  total: string;
}

interface EnvioAPI {
  shipment_id: number;
  customer_name: string | null;
  branch_name: string;
  shipment_date: string | null;
  status: string;
}

interface ImportacionAPI {
  import_id: number;
  document_number: string;
  import_date: string;
  supplier_name: string;
  status: string;
}

interface InventarioAPI {
  branch_id?: number;
  stock: number;
  minimum_stock: number;
}

interface UsuarioAPI {
  role: string;
  status: string;
}

interface Sucursal {
  id: number;
  nombre: string;
  detalle: string;
}

interface Contadores {
  stockBajo: number | null;
  personal: number | null;
  importaciones: number | null;
}

const ACTIVIDADES_VISIBLES = 4;

const ESTADO_ENVIO: Record<string, string> = {
  PENDING: "pendiente",
  PREPARING: "en preparación",
  SHIPPED: "en camino",
  DELIVERED: "entregado",
  CANCELLED: "cancelado",
};

const ESTADO_IMPORTACION: Record<string, string> = {
  PENDING: "pendiente",
  IN_TRANSIT: "en tránsito",
  RECEIVED: "recibida",
  CANCELLED: "cancelada",
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

/** "YYYY-MM-DD[ HH:MM:SS]" sin zona horaria: se interpreta en hora local. */
function fechaLocal(texto: string): Date {
  const [fecha, hora = "00:00:00"] = texto.split(" ");
  const [a, m, d] = fecha.split("-").map(Number);
  const [h, mi, s] = hora.split(":").map(Number);

  return new Date(a, m - 1, d, h, mi, s);
}

/** "hace 15 minutos", "hace 3 días" o la fecha si es más antigua. */
function haceCuanto(
  fecha: Date,
  ahora: number,
  soloDia = false
): string {
  const minutos = Math.floor((ahora - fecha.getTime()) / 60000);

  const plural = (n: number, unidad: string) =>
    `hace ${n} ${unidad}${n === 1 ? "" : "s"}`;

  if (!soloDia) {
    if (minutos < 1) return "hace un momento";

    if (minutos < 60)
      return plural(minutos, "minuto");

    if (minutos < 24 * 60)
      return plural(Math.floor(minutos / 60), "hora");
  }

  const dias = Math.floor(minutos / (24 * 60));

  if (soloDia && dias < 1) return "hoy";

  if (dias < 7)
    return plural(Math.max(dias, 1), "día");

  return fecha.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Clases compartidas por los botones de Acciones Rápidas
const accionClase =
  "group min-h-36 bg-[#2a302b] border border-gray-800 border-l-4 p-4 rounded-xl flex flex-col items-center justify-center gap-2 text-center cursor-pointer hover:bg-[#39423b] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a441]";

const imagenClase =
  "object-contain mb-1 transition-transform duration-200 group-hover:scale-110";

const textoClase =
  "text-sm text-gray-300 font-medium transition-colors group-hover:text-white";

const contadorClase =
  "mt-1 text-2xl font-bold tracking-tight";

const contador = (valor: number | null) =>
  valor === null ? "—" : valor.toLocaleString("es-MX");

export default function Home() {
  const router = useRouter();

  const [actividades, setActividades] =
    useState<Actividad[] | null>(null);

  const [sucursales, setSucursales] =
    useState<Sucursal[] | null>(null);

  const [contadores, setContadores] = useState<Contadores>({
    stockBajo: null,
    personal: null,
    importaciones: null,
  });

  const [datosGraficas, setDatosGraficas] = useState<{
    inventario: InventarioAPI[] | null;
    sucursales: SucursalAPI[] | null;
    importaciones: ImportacionAPI[] | null;
  } | null>(null);

  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    const token = getToken();

    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    // Cada fuente por separado: si una falla, el resto del inicio se muestra
    Promise.allSettled([
      apiGet<VentaAPI[]>("/sales?page=1&size=10", token, signal),
      apiGet<EnvioAPI[]>("/shipments?page=1&size=10", token, signal),
      apiGet<ImportacionAPI[]>("/imports", token, signal),
      apiGet<SucursalAPI[]>("/branches", token, signal),
      apiGet<InventarioAPI[]>("/inventory", token, signal),
      apiGet<UsuarioAPI[]>("/users", token, signal),
    ])
      .then((resultados) => {
        if (signal.aborted) return;

        if (
          resultados.some(
            (r) =>
              r.status === "rejected" &&
              r.reason instanceof SesionExpirada
          )
        ) {
          clearSession();
          router.replace("/");
          return;
        }

        const [
          ventas,
          envios,
          importaciones,
          ramas,
          inventario,
          usuarios,
        ] = resultados.map(
          (r) => (r.status === "fulfilled" ? r.value : null)
        ) as [
          VentaAPI[] | null,
          EnvioAPI[] | null,
          ImportacionAPI[] | null,
          SucursalAPI[] | null,
          InventarioAPI[] | null,
          UsuarioAPI[] | null,
        ];

        // Actividad reciente: ventas, envíos e importaciones
        const ahora = Date.now();

        const eventos: (Actividad & { fecha: Date })[] = [
          ...(ventas ?? []).map((v) => {
            const fecha = new Date(v.sale_date);

            return {
              id: `venta-${v.sale_id}`,
              nombre: `Venta #${v.sale_id} registrada · ${moneda.format(
                Number(v.total)
              )}`,
              persona: v.customer_name ?? "Público general",
              sucursal: v.branch_name,
              hora: haceCuanto(fecha, ahora),
              fecha,
            };
          }),

          ...(envios ?? [])
            .filter((e) => e.shipment_date !== null)
            .map((e) => {
              const fecha = fechaLocal(e.shipment_date as string);

              return {
                id: `envio-${e.shipment_id}`,
                nombre: `Envío #${e.shipment_id} ${
                  ESTADO_ENVIO[e.status] ?? e.status
                }`,
                persona: e.customer_name ?? "—",
                sucursal: e.branch_name,
                hora: haceCuanto(fecha, ahora),
                fecha,
              };
            }),

          ...(importaciones ?? []).map((i) => {
            const fecha = fechaLocal(i.import_date);

            return {
              id: `importacion-${i.import_id}`,
              nombre: `Importación ${i.document_number} ${
                ESTADO_IMPORTACION[i.status] ?? i.status
              }`,
              etiquetaPersona: "Proveedor",
              persona: i.supplier_name,
              hora: haceCuanto(fecha, ahora, true),
              fecha,
            };
          }),
        ];

        eventos.sort(
          (a, b) => b.fecha.getTime() - a.fecha.getTime()
        );

        setActividades(
          eventos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            etiquetaPersona: e.etiquetaPersona,
            persona: e.persona,
            sucursal: e.sucursal,
            hora: e.hora,
          }))
        );

        setSucursales(
          ramas === null
            ? null
            : ramas
                .filter((s) => s.status === "ACTIVE")
                .map((s) => ({
                  id: s.branch_id,
                  nombre: s.name,
                  detalle: s.city,
                }))
        );

        setDatosGraficas({
          inventario,
          sucursales: ramas,
          importaciones
        });

        setContadores({
          stockBajo:
            inventario === null
              ? null
              : inventario.filter(
                  (i) =>
                    i.stock != null &&
                    i.minimum_stock != null &&
                    String(i.stock).trim() !== "" &&
                    String(i.minimum_stock).trim() !== "" &&
                    Number.isSafeInteger(Number(i.stock)) &&
                    Number.isSafeInteger(Number(i.minimum_stock)) &&
                    Number(i.stock) > 0 &&
                    Number(i.minimum_stock) >= 0 &&
                    Number(i.stock) <= Number(i.minimum_stock)
                ).length,

          // Personal = cuentas activas que no son clientes
          personal:
            usuarios === null
              ? null
              : usuarios.filter(
                  (u) =>
                    u.status === "ACTIVE" &&
                    u.role !== "CUSTOMER"
                ).length,

          importaciones:
            importaciones === null
              ? null
              : importaciones.filter(
                  (i) =>
                    i.status === "PENDING" ||
                    i.status === "IN_TRANSIT"
                ).length,
        });
      })
      .catch((err) => {
        if (!esCancelacion(err)) setActividades([]);
      });

    return () => controller.abort();
  }, [router]);

  const visibles = verTodas
    ? actividades
    : actividades?.slice(0, ACTIVIDADES_VISIBLES);

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">

        {/* TÍTULO Y RUTA DE ACCESO */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Inicio
            </h1>

            <p className="text-sm text-gray-400 mt-1">
              Actividad Reciente
            </p>
          </div>

          <Link
            href="/MainAdmin/AdminResources"
            className="text-sm text-[#d9a441] font-medium hover:underline"
          >
            &gt; Administración De Recursos
          </Link>
        </div>

        {/* SECCION IZQ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

          {/* Actividad Reciente */}
          <div className="lg:col-span-6 bg-[#2a302b] p-6 rounded-xl border border-gray-800 flex flex-col gap-4">

            {actividades === null ? (
              <p className="text-sm text-gray-400">
                Cargando actividad...
              </p>
            ) : actividades.length === 0 ? (
              <p className="text-sm text-gray-400">
                No hay actividad reciente para mostrar.
              </p>
            ) : (
              visibles?.map((item) => (
                <BloqueActividad key={item.id} {...item} />
              ))
            )}

            {actividades &&
              actividades.length > ACTIVIDADES_VISIBLES && (
                <button
                  type="button"
                  onClick={() => setVerTodas((v) => !v)}
                  className="self-start hover:text-[#d9a441] transition-colors cursor-pointer"
                >
                  {verTodas ? "Ver menos" : "Ver todos"}
                </button>
              )}
          </div>

          {/* SECCION DER */}
          <div className="lg:col-span-6 flex flex-col gap-6">

            {/* Sucursales activas */}
            <div className="bg-[#2a302b] p-6 rounded-xl border border-gray-800">

              <h2 className="text-lg font-semibold mb-4">
                Sucursales activas

                {sucursales && (
                  <span className="ml-2 text-sm font-normal text-gray-400">
                    ({sucursales.length})
                  </span>
                )}
              </h2>

              <div className="flex flex-col gap-3">

                {sucursales === null ? (
                  <p className="text-sm text-gray-400">
                    Cargando sucursales...
                  </p>
                ) : sucursales.length === 0 ? (
                  <p className="text-sm text-gray-400">
                    No hay sucursales activas.
                  </p>
                ) : (
                  sucursales.map((s) => (
                    <Link
                      key={s.id}
                      href={`/MainAdmin/AdminResources/Reports/BranchSales/${s.id}`}
                      className="h-14 bg-[#39423b] rounded-lg px-4 flex items-center justify-between hover:bg-[#434d45] transition-colors"
                    >
                      <span className="text-sm font-medium">
                        {s.nombre}
                      </span>

                      <span className="text-xs text-gray-400">
                        {s.detalle}
                      </span>
                    </Link>
                  ))
                )}

              </div>
            </div>

            {/* Acciones Rápidas */}
            <div>

              <p className="text-sm font-medium text-gray-400 mb-3">
                Acciones rápidas
              </p>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">

                {/* Botón Reporte de Ventas */}
                <Link
                  href="/MainAdmin/AdminResources/Reports/OverallSales"
                  className={`${accionClase} border-l-[#d9a441]`}
                >
                  <Image
                    src="/Images/icons/ventas.svg"
                    alt=""
                    width={32}
                    height={32}
                    className={imagenClase}
                  />

                  <span className={textoClase}>
                    Reporte de Ventas
                  </span>

                  <span className="mt-1 text-xs font-semibold text-[#d9a441]">
                    Consultar reporte
                  </span>
                </Link>

                {/* Botón Productos con stock bajo */}
                <Link
                  href="/MainAdmin/AdminResources/LowStock"
                  className={`${accionClase} border-l-yellow-300`}
                  title="Productos con existencias positivas en su mínimo o por debajo"
                >
                  <Image
                    src="/Images/icons/p.png"
                    alt=""
                    width={32}
                    height={32}
                    className={imagenClase}
                  />

                  <span className={textoClase}>
                    Productos con stock bajo
                  </span>

                  <span className={`${contadorClase} text-yellow-300`}>
                    {contador(contadores.stockBajo)}
                  </span>
                </Link>

                {/* Botón Personal Activo */}
                <Link
                  href="/MainAdmin/AdminResources/Users"
                  className={`${accionClase} border-l-green-300`}
                >
                  <Image
                    src="/Images/icons/u.png"
                    alt=""
                    width={32}
                    height={32}
                    className={imagenClase}
                  />

                  <span className={textoClase}>
                    Personal Activo
                  </span>

                  <span className={`${contadorClase} text-green-300`}>
                    {contador(contadores.personal)}
                  </span>
                </Link>

                {/* Botón Importaciones Pendientes */}
                <Link
                  href="/MainAdmin/AdminResources/Imports"
                  className={`${accionClase} border-l-blue-400`}
                >
                  <Image
                    src="/Images/icons/imports.png"
                    alt=""
                    width={32}
                    height={32}
                    className={imagenClase}
                  />

                  <span className={textoClase}>
                    Importaciones Pendientes
                  </span>

                  <span className={`${contadorClase} text-blue-400`}>
                    {contador(contadores.importaciones)}
                  </span>
                </Link>

              </div>
            </div>
          </div>
        </div>
        {datosGraficas === null ? (
          <p role="status" className="mt-8 text-sm text-gray-400">
            Cargando panorama general...
          </p>
        ) : (
          <AdminCharts
            inventario={datosGraficas.inventario}
            sucursales={datosGraficas.sucursales}
            importaciones={datosGraficas.importaciones}
          />
        )}

      </main>
    </div>
  );
}