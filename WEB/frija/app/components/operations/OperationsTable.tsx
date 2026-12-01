"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGet, SesionExpirada } from "@/lib/api";
import { getToken, decodeToken, clearSession } from "@/lib/auth";

type Registro = Record<string, unknown>;

type Modulo =
  | "products"
  | "inventory"
  | "lowstock"
  | "movements"
  | "imports";

const CONFIG: Record<Modulo, {
  endpoint: string;
  columnas: [string, string][];
}> = {
  products: {
    endpoint: "/products",
    columnas: [
      ["product_id", "ID"],
      ["name", "Producto"],
      ["presentation", "Presentacion"],
      ["content_ml", "Contenido (ml)"],
      ["sale_price", "Precio"],
      ["status", "Estado"]
    ]
  },
  inventory: {
    endpoint: "/inventory",
    columnas: [
      ["product_name", "Producto"],
      ["branch_name", "Sucursal"],
      ["stock", "Existencias"],
      ["minimum_stock", "Stock minimo"],
      ["last_update", "Actualizacion"]
    ]
  },
  lowstock: {
    endpoint: "/inventory",
    columnas: [
      ["product_name", "Producto"],
      ["branch_name", "Sucursal"],
      ["stock", "Existencias"],
      ["minimum_stock", "Stock minimo"]
    ]
  },
  movements: {
    endpoint: "/inventory-movements",
    columnas: [
      ["movement_id", "ID"],
      ["product_name", "Producto"],
      ["branch_name", "Sucursal"],
      ["type", "Movimiento"],
      ["quantity", "Cantidad"],
      ["reason", "Motivo"]
    ]
  },
  imports: {
    endpoint: "/imports",
    columnas: [
      ["import_id", "ID"],
      ["document_number", "Documento"],
      ["branch_name", "Sucursal"],
      ["supplier_id", "Proveedor ID"],
      ["import_date", "Fecha"],
      ["status", "Estado"]
    ]
  }
};

const TRADUCCIONES: Record<string, string> = {
  ACTIVE: "Activo",
  INACTIVE: "Inactivo",
  PENDING: "Pendiente",
  IN_TRANSIT: "En transito",
  RECEIVED: "Recibido",
  CANCELLED: "Cancelado",
  IN: "Entrada",
  OUT: "Salida",
  ADJUSTMENT: "Ajuste"
};

function mostrar(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") {
    return "—";
  }

  const texto = String(valor);
  return TRADUCCIONES[texto] ?? texto;
}

export default function OperationsTable({
  titulo,
  modulo
}: {
  titulo: string;
  modulo: Modulo;
}) {
  const router = useRouter();
  const config = CONFIG[modulo];

  const [datos, setDatos] = useState<Registro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("");
  const [pagina, setPagina] = useState(1);
  const [actualizar, setActualizar] = useState(0);

  const [detalle, setDetalle] = useState<unknown>(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const [detalleCargando, setDetalleCargando] = useState(false);
  const [detalleError, setDetalleError] = useState("");

  async function consultarDetalle(fila: Registro) {
    if (detalleCargando) return;

    const token = getToken();
    const id = Number(fila.import_id);

    if (!token) {
      router.replace("/");
      return;
    }

    if (!Number.isSafeInteger(id) || id <= 0) return;

    setDetalle(null);
    setDetalleError("");
    setDetalleAbierto(true);
    setDetalleCargando(true);

    try {
      const resultado = await apiGet<unknown>(
        `/imports/${id}`, token
      );

      setDetalle(resultado);
    } catch (err) {
      if (err instanceof SesionExpirada) {
        clearSession();
        router.replace("/");
        return;
      }

      setDetalleError(
        err instanceof Error ? err.message : "Error de consulta."
      );
    } finally {
      setDetalleCargando(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function cargar() {
      setCargando(true);
      setError("");
      setDatos([]);

      try {
        const token = getToken();

        if (!token) {
          router.replace("/");
          return;
        }

        const sesion = decodeToken(token);

        if (!sesion) {
          clearSession();
          router.replace("/");
          return;
        }

        let registros: Registro[];

        if (modulo === "products") {
          registros = await apiGet<Registro[]>(
            "/products", token, controller.signal
          );
        } else {
          const usuario = await apiGet<Registro>(
            `/users/${sesion.sub}`,
            token,
            controller.signal
          );

          const sucursal = Number(usuario.branch_id);

          if (!Number.isSafeInteger(sucursal) || sucursal <= 0) {
            throw new Error(
              "Tu cuenta no tiene una sucursal asignada."
            );
          }

          const endpoint =
            modulo === "inventory" || modulo === "lowstock"
              ? `/inventory/branch/${sucursal}`
              : config.endpoint;

          const [filas, productos, sucursales] =
            await Promise.all([
              apiGet<Registro[]>(
                endpoint, token, controller.signal
              ),
              apiGet<Registro[]>(
                "/products", token, controller.signal
              ),
              apiGet<Registro[]>(
                "/branches", token, controller.signal
              )
            ]);

          const nombresProductos = new Map(
            productos.map(p => [
              String(p.product_id), String(p.name)
            ])
          );

          const nombresSucursales = new Map(
            sucursales.map(s => [
              String(s.branch_id), String(s.name)
            ])
          );

          registros = filas
            .filter(f => Number(f.branch_id) === sucursal)
            .map(f => ({
              ...f,
              product_name:
                nombresProductos.get(String(f.product_id))
                ?? f.product_id,
              branch_name:
                nombresSucursales.get(String(f.branch_id))
                ?? f.branch_id
            }));
        }

        if (modulo === "lowstock") {
          registros = registros.filter(f =>
            f.stock != null &&
            f.minimum_stock != null &&
            Number(f.stock) <= Number(f.minimum_stock)
          );
        }

        if (!controller.signal.aborted) {
          setDatos(registros);
          setPagina(1);
        }

      } catch (err) {
        if (controller.signal.aborted) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "No se pudo conectar con el servidor."
        );
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    }

    void cargar();

    return () => controller.abort();
  }, [modulo, config.endpoint, actualizar, router]);

  const campoFiltro =
    modulo === "movements" ? "type" : "status";

  const opciones = Array.from(new Set(
    datos.map(f => String(f[campoFiltro] ?? ""))
      .filter(Boolean)
  ));

  const visibles = datos.filter(f => {
    const coincideBusqueda = config.columnas.some(([campo]) =>
      mostrar(f[campo])
        .toLowerCase()
        .includes(busqueda.trim().toLowerCase())
    );

    return coincideBusqueda &&
      (!filtro || String(f[campoFiltro]) === filtro);
  });

  const totalPaginas = Math.max(
    1, Math.ceil(visibles.length / 15)
  );

  const paginaActual = Math.min(pagina, totalPaginas);

  const filas = visibles.slice(
    (paginaActual - 1) * 15,
    paginaActual * 15
  );

  function exportarCSV() {
    function escapar(valor: unknown) {
      let texto = mostrar(valor);

      if (/^[\s]*[=+\-@]/.test(texto)) {
        texto = "'" + texto;
      }

      return '"' + texto.replace(/"/g, '""') + '"';
    }

    const encabezados = config.columnas
      .map(([, nombre]) => escapar(nombre))
      .join(",");

    const registros = visibles.map(fila =>
      config.columnas
        .map(([campo]) => escapar(fila[campo]))
        .join(",")
    );

    const contenido = "\uFEFF" +
      [encabezados, ...registros].join("\r\n");

    const archivo = new Blob([contenido], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download =
      `${modulo}-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const inputClase =
    "rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";

  const botonClase =
    "rounded-md border border-gray-700 bg-[#39423b] px-4 py-2 text-sm hover:bg-[#434d45] disabled:opacity-40";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-2 text-sm text-gray-400">
            Consulta de informacion del sistema
          </p>
        </div>

        <button
          className={botonClase}
          disabled={cargando}
          onClick={() => setActualizar(n => n + 1)}
        >
          Actualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={cargando || !!error || visibles.length === 0}
          onClick={exportarCSV}
          className="rounded-xl bg-[#d9a441] px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-40"
        >
          Exportar CSV
        </button>

        <input
          className={inputClase}
          placeholder="Buscar registros..."
          aria-label="Buscar registros"
          value={busqueda}
          onChange={e => {
            setBusqueda(e.target.value);
            setPagina(1);
          }}
        />

        {opciones.length > 0 && (
          <select
            className={inputClase}
            aria-label="Filtrar registros"
            value={filtro}
            onChange={e => {
              setFiltro(e.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos</option>
            {opciones.map(o => (
              <option key={o} value={o}>
                {mostrar(o)}
              </option>
            ))}
          </select>
        )}

        <button
          className={botonClase}
          onClick={() => {
            setBusqueda("");
            setFiltro("");
            setPagina(1);
          }}
        >
          Limpiar filtros
        </button>
      </div>

      {cargando ? (
        <p role="status" className="p-6 text-gray-400">
          Cargando informacion...
        </p>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-red-300">
          {error}
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-400">
            {visibles.length} registros encontrados
          </p>

          <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#2a302b]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#39423b] text-xs font-medium text-gray-300">
                <tr>
                  {config.columnas.map(([campo, nombre]) => (
                    <th key={campo} className="whitespace-nowrap py-3 px-6">
                      {nombre}
                    </th>
                  ))}
                  {modulo === "imports" && (
                    <th className="py-3 px-6">Acciones</th>
                  )}
                </tr>
              </thead>

              <tbody>
                {filas.map((fila, i) => (
                  <tr key={i} className="border-t border-gray-800 hover:bg-[#434d45]">
                    {config.columnas.map(([campo]) => (
                      <td key={campo} className="py-3 px-6">
                        {mostrar(fila[campo])}
                      </td>
                    ))}


                    {modulo === "imports" && (
                      <td className="py-3 px-6">
                        <button
                          type="button"
                          disabled={detalleCargando}
                          onClick={() => void consultarDetalle(fila)}
                          className="rounded-lg border border-[#d9a441]/40 px-3 py-2 text-[#d9a441] disabled:opacity-40"
                        >
                          Ver detalle
                        </button>
                      </td>
                    )}
</tr>
                ))}

                {filas.length === 0 && (
                  <tr>
                    <td colSpan={config.columnas.length + (modulo === "imports" ? 1 : 0)}
                      className="p-8 text-center text-gray-400">
                      No se encontraron registros.
                    </td>

                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              className={botonClase}
              disabled={paginaActual <= 1}
              onClick={() => setPagina(paginaActual - 1)}
            >
              Anterior
            </button>

            <span className="text-sm text-gray-400">
              Pagina {paginaActual} de {totalPaginas}
            </span>

            <button
              className={botonClase}
              disabled={paginaActual >= totalPaginas}
              onClick={() => setPagina(paginaActual + 1)}
            >
              Siguiente
            </button>
          </div>
        </>
      )}
      {detalleAbierto && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Detalle de importacion"
            className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-xl border border-gray-800 bg-[#414944] p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-[#d9a441]">
                Detalle de importacion
              </h2>

              <button
                disabled={detalleCargando}
                onClick={() => setDetalleAbierto(false)}
                className="rounded-lg border border-gray-800 px-4 py-2 disabled:opacity-40"
              >
                Cerrar
              </button>
            </div>

            {detalleCargando ? (
              <p>Cargando detalle...</p>
            ) : detalleError ? (
              <p role="alert" className="text-red-300">
                {detalleError}
              </p>
            ) : (
              <pre className="whitespace-pre-wrap break-words rounded-xl bg-black/30 p-4 text-sm">
                {JSON.stringify(detalle, null, 2)}
              </pre>
            )}
          </section>
        </div>
      )}

    </section>
  );
}