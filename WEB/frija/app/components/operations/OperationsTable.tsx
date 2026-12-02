"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../ToastProvider";
import FrijaSkeleton from "../FrijaSkeleton";
import FrijaLoader from "../FrijaLoader";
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
      ["presentation", "Presentación"],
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
      ["minimum_stock", "Stock mínimo"],
      ["last_update", "Actualización"]
    ]
  },
  lowstock: {
    endpoint: "/inventory",
    columnas: [
      ["product_name", "Producto"],
      ["branch_name", "Sucursal"],
      ["stock", "Existencias"],
      ["minimum_stock", "Stock mínimo"],
      // Unidades que faltan para volver al mínimo (se calcula al cargar)
      ["faltantes", "Faltan"]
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

function numeroValido(valor: unknown): number | null {
  if (valor == null || String(valor).trim() === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

function estadoStock(fila: Registro): string {
  const stock = numeroValido(fila.stock);
  const minimo = numeroValido(fila.minimum_stock);

  if (stock === null || !Number.isSafeInteger(stock) || stock < 0) return "Sin datos";
  if (stock === 0) return "Agotado";
  if (minimo === null || !Number.isSafeInteger(minimo) || minimo < 0) return "Sin datos";
  if (stock <= minimo) return "Stock bajo";

  return "Disponible";
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function valorTabla(campo: string, fila: Registro): string {
  if (campo === "estado_stock") return estadoStock(fila);

  const valor = fila[campo];

  if (campo === "sale_price") {
    const precio = numeroValido(valor);

    return precio === null
      ? "—"
      : new Intl.NumberFormat("es-MX", {
          style: "currency",
          currency: "MXN"
        }).format(precio);
  }

  if (["last_update", "import_date"].includes(campo)) {
    const fecha = String(valor ?? "");
    const partes = fecha.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (partes) {
      return `${partes[3]}/${partes[2]}/${partes[1]}`;
    }
  }

  return mostrar(valor).replace("En transito", "En tránsito");
}

function claseEstado(estado: string): string {
  const colores: Record<string, string> = {
    Disponible: "bg-green-500/10 text-green-300",
    Activo: "bg-green-500/10 text-green-300",
    Recibido: "bg-green-500/10 text-green-300",
    Entrada: "bg-green-500/10 text-green-300",
    "Stock bajo": "bg-yellow-500/10 text-yellow-300",
    Pendiente: "bg-yellow-500/10 text-yellow-300",
    Agotado: "bg-red-500/10 text-red-300",
    Inactivo: "bg-red-500/10 text-red-300",
    Cancelado: "bg-red-500/10 text-red-300",
    Salida: "bg-orange-500/10 text-orange-300",
    "En tránsito": "bg-blue-500/10 text-blue-300",
    Ajuste: "bg-blue-500/10 text-blue-300"
  };

  return colores[estado] ?? "bg-gray-500/10 text-gray-300";
}

function DetalleImportacion({
  registro,
  catalogo
}: {
  registro: Registro;
  catalogo: Registro[];
}) {
  const detallesValidos = Array.isArray(registro.details);

  const detalles: Registro[] = detallesValidos
    ? (registro.details as unknown[]).filter(
        (item): item is Registro =>
          !!item && typeof item === "object" && !Array.isArray(item)
      )
    : [];

  const moneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
  });

  function costo(valor: unknown): string {
    const numero = numeroValido(valor);

    return numero !== null && numero >= 0
      ? moneda.format(numero)
      : "No disponible";
  }

  function nombreProducto(id: unknown): string {
    const producto = catalogo.find(
      p => String(p.product_id) === String(id)
    );

    return producto
      ? mostrar(producto.name)
      : `Producto #${mostrar(id)}`;
  }

  function cantidadValida(fila: Registro): boolean {
    const cantidad = numeroValido(fila.quantity);

    return cantidad !== null &&
      Number.isSafeInteger(cantidad) &&
      cantidad > 0;
  }

  function subtotal(fila: Registro): number | null {
    const cantidad = numeroValido(fila.quantity);
    const precio = numeroValido(fila.unit_cost);

    if (
      !cantidadValida(fila) ||
      cantidad === null ||
      precio === null ||
      precio < 0
    ) return null;

    const total = cantidad * precio;

    return Number.isFinite(total) ? total : null;
  }

  const unidades = detalles.reduce(
    (total, fila) => total + (numeroValido(fila.quantity) ?? 0),
    0
  );

  const totalCosto = detalles.reduce(
    (total, fila) => total + (subtotal(fila) ?? 0),
    0
  );

  const unidadesCompletas =
    detallesValidos &&
    detalles.length > 0 &&
    detalles.length === (registro.details as unknown[]).length &&
    detalles.every(cantidadValida);

  const costoCompleto =
    unidadesCompletas &&
    detalles.every(fila => subtotal(fila) !== null) &&
    Number.isFinite(totalCosto);

  const estado = valorTabla("status", registro);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#29312d] p-5">
        <div>
          <p className="text-sm text-gray-400">
            Número de documento
          </p>
          <h3 className="mt-1 text-2xl font-bold">
            {mostrar(registro.document_number)}
          </h3>
        </div>

        <span className={`rounded-md px-3 py-2 text-sm font-medium ${claseEstado(estado)}`}>
          {estado}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["ID de importación", mostrar(registro.import_id)],
          ["Sucursal", mostrar(registro.branch_name ?? registro.branch_id)],
          ["ID del proveedor", mostrar(registro.supplier_id)],
          ["Fecha de importación", valorTabla("import_date", registro)]
        ].map(([etiqueta, valor]) => (
          <div
            key={etiqueta}
            className="rounded-lg border border-gray-700 bg-[#39423b] p-4"
          >
            <p className="text-sm text-gray-400">{etiqueta}</p>
            <p className="mt-1 font-semibold">{valor}</p>
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-3 font-semibold">
          Productos de la importación
        </h3>

        <div className="overflow-x-auto rounded-lg border border-gray-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#29312d] text-gray-300">
              <tr>
                <th className="p-3">Producto</th>
                <th className="p-3 text-right">Cantidad</th>
                <th className="p-3 text-right">Costo unitario</th>
                <th className="p-3 text-right">Subtotal</th>
              </tr>
            </thead>

            <tbody>
              {detalles.map((fila, indice) => (
                <tr
                  key={String(fila.import_detail_id ?? indice)}
                  className="border-t border-gray-700"
                >
                  <td className="p-3">
                    {nombreProducto(fila.product_id)}
                    <p className="mt-1 text-xs text-gray-400">
                      ID: {mostrar(fila.product_id)}
                    </p>
                  </td>

                  <td className="p-3 text-right">
                    {mostrar(fila.quantity)}
                  </td>

                  <td className="whitespace-nowrap p-3 text-right">
                    {costo(fila.unit_cost)}
                  </td>

                  <td className="whitespace-nowrap p-3 text-right">
                    {costo(subtotal(fila))}
                  </td>
                </tr>
              ))}

              {detalles.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-400">
                    No hay detalles de productos disponibles.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[#29312d] p-4">
          <p className="text-sm text-gray-400">Total de unidades</p>
          <p className="mt-1 text-2xl font-bold">
            {unidadesCompletas ? unidades.toLocaleString("es-MX") : "No disponible"}
          </p>
        </div>

        <div className="rounded-xl bg-[#29312d] p-4">
          <p className="text-sm text-gray-400">
            Costo total de mercancía
          </p>
          <p className="mt-1 text-2xl font-bold text-[#d9a441]">
            {costoCompleto ? moneda.format(totalCosto) : "No disponible"}
          </p>
        </div>
      </div>

      <p className="text-xs text-gray-400">
        Los importes se calculan con las cantidades y costos
        unitarios registrados en la importación.
      </p>
    </div>
  );
}

export default function OperationsTable({
  titulo,
  modulo
}: {
  titulo: string;
  modulo: Modulo;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const config = CONFIG[modulo];

  const [datos, setDatos] = useState<Registro[]>([]);
  const [catalogo, setCatalogo] = useState<Registro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState<"csv" | "xlsx" | null>(null);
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

    if (modulo === "products") {
      setDetalle(fila);
      setDetalleError("");
      setDetalleAbierto(true);
      return;
    }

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

      if (!resultado || typeof resultado !== "object" || Array.isArray(resultado)) {
        throw new Error("El servidor no devolvió un detalle válido.");
      }

      const importacion = resultado as Registro;

      if (String(importacion.branch_id) !== String(fila.branch_id)) {
        throw new Error("La importación no corresponde a la sucursal consultada.");
      }

      setDetalle({
        ...importacion,
        branch_name: fila.branch_name
      });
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

          if (!controller.signal.aborted) {
            setCatalogo(productos);
          }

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
          // Misma regla que Inventario (estadoStock): un producto agotado
          // (0 unidades) también necesita surtirse, así que se incluye junto
          // con los que están en o por debajo de su stock mínimo.
          const prioridad: Record<string, number> = { Agotado: 0, "Stock bajo": 1 };

          registros = registros
            .filter(f => estadoStock(f) in prioridad)
            .map(f => ({
              ...f,
              faltantes: Math.max(
                (numeroValido(f.minimum_stock) ?? 0) - (numeroValido(f.stock) ?? 0),
                0
              )
            }))
            // Primero los agotados, luego los que más unidades necesitan
            .sort((a, b) =>
              prioridad[estadoStock(a)] - prioridad[estadoStock(b)]
              || Number(b.faltantes) - Number(a.faltantes)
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

  const esInventario =
    modulo === "inventory" || modulo === "lowstock";

  const columnasVista: [string, string][] = esInventario
    ? [...config.columnas, ["estado_stock", "Estado"]]
    : config.columnas;

  const campoFiltro = esInventario
    ? "estado_stock"
    : modulo === "movements" ? "type" : "status";

  function obtenerFiltro(fila: Registro): string {
    return esInventario
      ? estadoStock(fila)
      : String(fila[campoFiltro] ?? "");
  }

  const opciones = Array.from(new Set(
    datos.map(obtenerFiltro).filter(Boolean)
  ));

  const visibles = datos.filter(f => {
    const coincideBusqueda = columnasVista.some(([campo]) =>
      normalizar(valorTabla(campo, f))
        .includes(normalizar(busqueda))
    );

    return coincideBusqueda &&
      (!filtro || obtenerFiltro(f) === filtro);
  });

  const totalPaginas = Math.max(
    1, Math.ceil(visibles.length / 15)
  );

  const paginaActual = Math.min(pagina, totalPaginas);

  const filas = visibles.slice(
    (paginaActual - 1) * 15,
    paginaActual * 15
  );

  async function exportarReporte(formato: "csv" | "xlsx") {
    if (exportando !== null) return;

    setExportando(formato);

    try {
      await generarReporte(formato);
    } finally {
      setExportando(null);
    }
  }

  async function generarReporte(formato: "csv" | "xlsx") {
    try {
    const nombres = {
      products: "Catalogo-de-productos",
      inventory: "Reporte-de-inventario",
      lowstock: "Reporte-de-stock-bajo",
      movements: "Historial-de-movimientos",
      imports: "Reporte-de-importaciones"
    };

    const encabezados: Record<string, string> = {
      product_id: "ID del producto",
      name: "Nombre del producto",
      presentation: "Presentación",
      content_ml: "Contenido (ml)",
      sale_price: "Precio unitario (MXN)",
      status: "Estado",
      product_name: "Nombre del producto",
      branch_name: "Sucursal",
      stock: "Existencias actuales",
      minimum_stock: "Existencias mínimas",
      last_update: "Última actualización",
      movement_id: "ID del movimiento",
      type: "Tipo de movimiento",
      quantity: "Cantidad de unidades",
      reason: "Motivo del movimiento",
      import_id: "ID de importación",
      document_number: "Número de documento",
      supplier_id: "ID del proveedor",
      import_date: "Fecha de importación",
      faltantes: "Unidades faltantes"
    };

    const columnas: [string, string][] =
      config.columnas.map(([campo, nombre]) => [
        campo, encabezados[campo] ?? nombre
      ]);

    if (modulo === "inventory" || modulo === "lowstock") {
      columnas.push(["estado_stock", "Estado de existencias"]);
      // Stock bajo ya trae la columna de faltantes en pantalla
      if (!columnas.some(([campo]) => campo === "faltantes")) {
        columnas.push(["faltantes", "Unidades faltantes"]);
      }
    }

    function escapar(valor: unknown): string {
      if (valor === null || valor === undefined) return '""';

      if (typeof valor === "number" && Number.isFinite(valor)) {
        return String(valor);
      }

      let texto = String(valor);

      if (/^[\s]*[=+\-@]/.test(texto) || /^[\t\r\n]/.test(texto)) {
        texto = "'" + texto;
      }

      return '"' + texto.replace(/"/g, '""') + '"';
    }

    function formatear(campo: string, fila: Registro): unknown {
      const valor = fila[campo];

      const stock = Number(fila.stock);
      const minimo = Number(fila.minimum_stock);

      const stockValido =
        fila.stock != null &&
        fila.minimum_stock != null &&
        Number.isFinite(stock) &&
        Number.isFinite(minimo);

      if (campo === "estado_stock") {
        return estadoStock(fila);
      }

      if (campo === "faltantes") {
        return stockValido ? Math.max(0, minimo - stock) : "";
      }

      if (valor == null || valor === "") return "";

      if (campo === "sale_price") {
        const precio = Number(valor);
        return Number.isFinite(precio) ? precio.toFixed(2) : "";
      }

      if (["stock", "minimum_stock", "quantity", "content_ml"].includes(campo)) {
        const numero = Number(valor);
        return Number.isFinite(numero) ? numero : "";
      }

      if (["last_update", "import_date"].includes(campo)) {
        const fecha = String(valor);
        const partes = fecha.match(/^(\d{4})-(\d{2})-(\d{2})/);

        if (partes) {
          return `${partes[3]}/${partes[2]}/${partes[1]}`;
        }

        return fecha;
      }

      return mostrar(valor).replace("En transito", "En tránsito");
    }

    const separador = ",";

    const cabecera = columnas
      .map(([, nombre]) => escapar(nombre))
      .join(separador);

    const registros = visibles.map(fila =>
      columnas.map(([campo]) =>
        escapar(formatear(campo, fila))
      ).join(separador)
    );

    const contenido = "\uFEFF" +
      [cabecera, ...registros].join("\r\n") + "\r\n";

    const ahora = new Date();

    const fecha = [
      ahora.getFullYear(),
      String(ahora.getMonth() + 1).padStart(2, "0"),
      String(ahora.getDate()).padStart(2, "0")
    ].join("-");

    const hora =
      String(ahora.getHours()).padStart(2, "0") +
      String(ahora.getMinutes()).padStart(2, "0") +
      String(ahora.getSeconds()).padStart(2, "0");

    const sucursales = Array.from(new Set(
      visibles.map(f => String(f.branch_name ?? "")).filter(Boolean)
    ));

    const sucursal = sucursales.length === 1
      ? sucursales[0]
      : sucursales.length > 1
        ? "Varias-sucursales"
        : "General";

    const nombreSucursal = sucursal
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .slice(0, 60);

    if (formato === "xlsx") {
      try {
        const ExcelJS = await import("exceljs");
        const libro = new ExcelJS.Workbook();

        libro.creator = "FRIJA BREWERY";
        libro.created = ahora;

        const hoja = libro.addWorksheet("Reporte", {
          views: [{ state: "frozen", ySplit: 7 }],
          properties: { defaultRowHeight: 22 }
        });

        const ultima = columnas.length;

        hoja.mergeCells(1, 1, 2, ultima);
        const tituloEmpresa = hoja.getCell("A1");

        tituloEmpresa.value = "FRIJA BREWERY";
        tituloEmpresa.font = {
          name: "Calibri",
          size: 24,
          bold: true,
          color: { argb: "FFD9A441" }
        };

        tituloEmpresa.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF29312D" }
        };

        tituloEmpresa.alignment = {
          vertical: "middle",
          horizontal: "center"
        };

        hoja.mergeCells(3, 1, 3, ultima);
        hoja.getCell("A3").value = titulo.toUpperCase();
        hoja.getCell("A3").font = {
          size: 16,
          bold: true,
          color: { argb: "FF29312D" }
        };

        hoja.mergeCells(4, 1, 4, ultima);
        hoja.getCell("A4").value =
          `Sucursal: ${sucursal} | Generado: ${ahora.toLocaleString("es-MX")}`;

        hoja.mergeCells(5, 1, 5, ultima);
        hoja.getCell("A5").value =
          `Registros exportados: ${visibles.length}`;

        hoja.mergeCells(6, 1, 6, ultima);
        hoja.getCell("A6").value =
          `Busqueda: ${busqueda || "Todas"} | Filtro: ${filtro ? mostrar(filtro) : "Todos"}`;

        const cabeceraExcel = hoja.getRow(7);

        cabeceraExcel.values = columnas.map(
          ([, nombre]) => nombre
        );

        cabeceraExcel.height = 32;

        cabeceraExcel.eachCell(celda => {
          celda.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF39423B" }
          };

          celda.font = {
            bold: true,
            color: { argb: "FFD9A441" }
          };

          celda.alignment = {
            vertical: "middle",
            horizontal: "center",
            wrapText: true
          };
        });

        visibles.forEach((registro, indice) => {
          const filaExcel = hoja.addRow(
            columnas.map(([campo]) => {
              const valor = formatear(campo, registro);

              if (campo === "sale_price" && valor !== "") {
                return Number(valor);
              }

              if (typeof valor === "number") {
                return valor;
              }

              if (["last_update", "import_date"].includes(campo)) {
                const partes = String(valor).match(
                  /^(\d{2})\/(\d{2})\/(\d{4})$/
                );

                if (partes) {
                  return new Date(Date.UTC(
                    Number(partes[3]),
                    Number(partes[2]) - 1,
                    Number(partes[1])
                  ));
                }
              }

              return String(valor ?? "");
            })
          );

          filaExcel.eachCell((celda, numero) => {
            const campo = columnas[numero - 1][0];

            celda.font = {
              name: "Calibri",
              size: 11,
              color: { argb: "FF29312D" }
            };

            celda.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: {
                argb: indice % 2 === 0
                  ? "FFF0F4F1"
                  : "FFFFFFFF"
              }
            };

            celda.border = {
              bottom: {
                style: "thin",
                color: { argb: "FFDCE3DD" }
              }
            };

            celda.alignment = {
              vertical: "middle",
              wrapText: true
            };

            if (campo === "sale_price") {
              celda.numFmt = '"$"#,##0.00';
            }

            if (["last_update", "import_date"].includes(campo)) {
              celda.numFmt = "dd/mm/yyyy";
            }

            if (typeof celda.value === "number" &&
                campo !== "sale_price") {
              celda.numFmt = "#,##0";
            }

            const estados: Record<string, string> = {
              "Agotado": "FFFADADA",
              "Stock bajo": "FFFFE8B0",
              "Disponible": "FFD8EEDC",
              "Activo": "FFD8EEDC",
              "Inactivo": "FFFADADA",
              "Recibido": "FFD8EEDC",
              "Pendiente": "FFFFE8B0",
              "Cancelado": "FFFADADA",
              "En tránsito": "FFDCEAF7"
            };

            if (["estado_stock", "status"].includes(campo)) {
              const color = estados[String(celda.value)];

              if (color) {
                celda.fill = {
                  type: "pattern",
                  pattern: "solid",
                  fgColor: { argb: color }
                };

                celda.font = {
                  bold: true,
                  color: { argb: "FF29312D" }
                };
              }
            }
          });
        });

        hoja.autoFilter = {
          from: { row: 7, column: 1 },
          to: { row: 7 + visibles.length, column: ultima }
        };

        columnas.forEach(([campo, nombre], indice) => {
          const longitud = Math.max(
            nombre.length,
            ...visibles.map(f =>
              String(formatear(campo, f) ?? "").length
            )
          );

          hoja.getColumn(indice + 1).width =
            Math.min(55, Math.max(16, longitud + 4));
        });

        const resumen = libro.addWorksheet("Resumen");

        resumen.columns = [
          { header: "Indicador", width: 38 },
          { header: "Resultado", width: 30 }
        ];

        resumen.addRow(["Empresa", "FRIJA BREWERY"]);
        resumen.addRow(["Reporte", titulo]);
        resumen.addRow(["Sucursal", sucursal]);
        resumen.addRow(["Registros exportados", visibles.length]);

        if (modulo === "inventory" || modulo === "lowstock") {
          const existencias = visibles.map(f =>
            formatear("stock", f)
          ).filter((v): v is number => typeof v === "number");

          const faltantes = visibles.map(f =>
            formatear("faltantes", f)
          ).filter((v): v is number => typeof v === "number");

          resumen.addRow([
            "Total de unidades",
            existencias.reduce((a, b) => a + b, 0)
          ]);

          resumen.addRow([
            "Productos agotados",
            visibles.filter(f =>
              formatear("estado_stock", f) === "Agotado"
            ).length
          ]);

          resumen.addRow([
            "Productos con stock bajo",
            visibles.filter(f =>
              formatear("estado_stock", f) === "Stock bajo"
            ).length
          ]);

          resumen.addRow([
            "Total de unidades faltantes",
            faltantes.reduce((a, b) => a + b, 0)
          ]);

          resumen.addRow([
            "Registros sin datos completos de stock",
            visibles.length - faltantes.length
          ]);
        }

        if (modulo === "products") {
          resumen.addRow([
            "Productos activos",
            visibles.filter(f => f.status === "ACTIVE").length
          ]);

          resumen.addRow([
            "Productos inactivos",
            visibles.filter(f => f.status === "INACTIVE").length
          ]);
        }

        if (modulo === "movements" || modulo === "imports") {
          const campo = modulo === "movements" ? "type" : "status";

          const grupos = Array.from(new Set(
            visibles.map(f => String(f[campo] ?? ""))
          ));

          grupos.forEach(grupo => {
            resumen.addRow([
              mostrar(grupo),
              visibles.filter(f =>
                String(f[campo] ?? "") === grupo
              ).length
            ]);
          });
        }

        resumen.getRow(1).eachCell(celda => {
          celda.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF29312D" }
          };

          celda.font = {
            bold: true,
            color: { argb: "FFD9A441" }
          };
        });

        resumen.eachRow((fila, numero) => {
          if (numero === 1) return;

          fila.eachCell(celda => {
            celda.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: {
                argb: numero % 2 === 0
                  ? "FFF0F4F1"
                  : "FFFFFFFF"
              }
            };
          });
        });

        try {
          const respuesta = await fetch("/Images/logo_gral.png");

          if (respuesta.ok) {
            const imagen = await respuesta.arrayBuffer();

            const logo = libro.addImage({
              buffer: imagen,
              extension: "png"
            });

            hoja.addImage(logo, {
              tl: { col: 0.1, row: 0.1 },
              ext: { width: 110, height: 38 }
            });
          }
        } catch {
          // El reporte puede generarse sin el logotipo.
        }

        const buffer = await libro.xlsx.writeBuffer();

        const archivoExcel = new Blob(
          [new Uint8Array(buffer)],
          {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          }
        );

        const urlExcel = URL.createObjectURL(archivoExcel);
        const enlaceExcel = document.createElement("a");

        enlaceExcel.href = urlExcel;
        enlaceExcel.download =
          `FRIJA-${nombres[modulo]}-${nombreSucursal}-${fecha}-${hora}.xlsx`;

        document.body.appendChild(enlaceExcel);
        enlaceExcel.click();
        enlaceExcel.remove();

        setTimeout(() => URL.revokeObjectURL(urlExcel), 1000);

        notify({
          type: "success",
          title: "Reporte Excel generado",
          message: `Se solicitó la descarga del archivo Excel con ${visibles.length} registros.`
        });

      } catch (err) {
        console.error(err);
        notify({
          type: "error",
          title: "Error de exportación",
          message: "No se pudo generar el reporte Excel. Inténtalo nuevamente."
        });
      }

      return;
    }
    const archivo = new Blob([contenido], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download =
      `FRIJA-${nombres[modulo]}-${nombreSucursal}-${fecha}-${hora}.csv`;

    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    notify({
      type: "success",
      title: "Reporte CSV generado",
      message: `Se solicitó la descarga del archivo CSV con ${visibles.length} registros.`
    });
    } catch (err) {
      console.error(err);

      notify({
        type: "error",
        title: "Error de exportación",
        message: "No se pudo generar el reporte. Inténtalo nuevamente."
      });
    }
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
            Consulta de información del sistema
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
          disabled={cargando || exportando !== null || !!error || visibles.length === 0}
          onClick={() => void exportarReporte("csv")}
          className="rounded-xl bg-[#d9a441] px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-40"
        >
          {exportando === "csv" ? "Generando CSV..." : "Descargar reporte CSV"}
        </button>

        <button
          type="button"
          disabled={cargando || exportando !== null || !!error || visibles.length === 0}
          onClick={() => void exportarReporte("xlsx")}
          className="rounded-xl border border-[#d9a441]/50 bg-[#39423b] px-4 py-3 font-semibold text-[#d9a441] hover:bg-[#434d45] disabled:opacity-40"
        >
          <span className="inline-flex items-center gap-2">
            {exportando === "xlsx" && (
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border-2 border-[#d9a441]/20 border-t-[#d9a441] motion-safe:animate-spin"
              />
            )}
            {exportando === "xlsx"
              ? "Generando Excel..."
              : "Descargar Excel"}
          </span>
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
            <option value="">Todos los estados</option>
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

      {exportando !== null && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-4 rounded-xl border border-[#d9a441]/30 bg-[#29312d] p-5"
        >
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-full border-2 border-[#d9a441]/20 border-t-[#d9a441] motion-safe:animate-spin"
            />

            <div>
              <p className="font-semibold text-[#d9a441]">
                Preparando reporte {exportando === "xlsx" ? "Excel" : "CSV"}
              </p>

              <p className="mt-1 text-sm text-gray-400">
                Organizando registros y generando el documento...
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-[#414944]"
          >
            <div className="h-full w-full rounded-full bg-[#d9a441] motion-safe:animate-pulse" />
          </div>
        </div>
      )}

      {cargando ? (
        <FrijaSkeleton
          tipo="tabla"
          mensaje="Obteniendo registros del servidor..."
        />
      ) : error ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-red-300">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setActualizar(n => n + 1)}
            className="mt-3 rounded-lg border border-red-400/30 px-4 py-2 text-sm hover:bg-red-500/10"
          >
            Reintentar consulta
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-400">
            Mostrando {filas.length} de {visibles.length} registros filtrados ({datos.length} totales)
          </p>

          <div className="overflow-x-auto rounded-xl border border-gray-800 bg-[#2a302b]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#39423b] text-xs font-medium text-gray-300">
                <tr>
                  {columnasVista.map(([campo, nombre]) => (
                    <th key={campo} className="whitespace-nowrap py-3 px-6">
                      {nombre}
                    </th>
                  ))}
                  {(modulo === "imports" || modulo === "products") && (
                    <th className="py-3 px-6">Acciones</th>
                  )}
                </tr>
              </thead>

              <tbody>
                {filas.map((fila, i) => (
                  <tr key={i} className="border-t border-gray-800 hover:bg-[#434d45]">
                    {columnasVista.map(([campo]) => (
                      <td key={campo} className="py-3 px-6">
                        {["status", "type", "estado_stock"].includes(campo) ? (
                          <span className={`inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${claseEstado(valorTabla(campo, fila))}`}>
                            {valorTabla(campo, fila)}
                          </span>
                        ) : (
                          valorTabla(campo, fila)
                        )}
                      </td>
                    ))}


                    {(modulo === "imports" || modulo === "products") && (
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
                    <td colSpan={columnasVista.length + ((modulo === "imports" || modulo === "products") ? 1 : 0)}
                      className="p-8 text-center text-gray-400">
                      {datos.length === 0 ? "No hay registros disponibles." : "No hay resultados para los filtros seleccionados."}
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
              Página {paginaActual} de {totalPaginas}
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
            aria-label={modulo === "products" ? "Detalle del producto" : "Detalle de importación"}
            className="max-h-[85vh] w-full max-w-4xl overflow-auto rounded-xl border border-gray-800 bg-[#414944] p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-[#d9a441]">
                {modulo === "products"
                  ? "Detalle del producto"
                  : "Detalle de importación"}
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
              <FrijaLoader
                titulo="Cargando detalle..."
                mensaje="Consultando información de la importación"
              />
            ) : detalleError ? (
              <p role="alert" className="text-red-300">
                {detalleError}
              </p>
            ) : modulo === "products" && detalle ? (
              <div className="space-y-5">
                <div className="rounded-xl bg-[#29312d] p-5">
                  <p className="text-xs uppercase tracking-wider text-[#d9a441]">
                    Catálogo de productos
                  </p>

                  <h3 className="mt-2 text-2xl font-bold">
                    {mostrar((detalle as Registro).name)}
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["product_id", "ID del producto"],
                    ["presentation", "Presentación"],
                    ["content_ml", "Contenido (ml)"],
                    ["sale_price", "Precio unitario (MXN)"],
                    ["status", "Estado"]
                  ].map(([campo, etiqueta]) => (
                    <div
                      key={campo}
                      className="rounded-xl border border-gray-700 bg-[#39423b] p-4"
                    >
                      <p className="mb-2 text-sm text-gray-400">
                        {etiqueta}
                      </p>

                      {campo === "status" ? (
                        <span className={`inline-flex rounded-md px-3 py-1 text-sm font-medium ${claseEstado(valorTabla(campo, detalle as Registro))}`}>
                          {valorTabla(campo, detalle as Registro)}
                        </span>
                      ) : (
                        <p className="font-semibold">
                          {valorTabla(campo, detalle as Registro)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              detalle && typeof detalle === "object" ? (
                <DetalleImportacion
                  registro={detalle as Registro}
                  catalogo={catalogo}
                />
              ) : (
                <p className="text-gray-400">
                  No hay información disponible.
                </p>
              )
            )}
          </section>
        </div>
      )}

    </section>
  );
}