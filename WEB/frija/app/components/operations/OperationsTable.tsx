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

  async function exportarReporte(formato: "csv" | "xlsx") {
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
      import_date: "Fecha de importación"
    };

    const columnas: [string, string][] =
      config.columnas.map(([campo, nombre]) => [
        campo, encabezados[campo] ?? nombre
      ]);

    if (modulo === "inventory" || modulo === "lowstock") {
      columnas.push(
        ["estado_stock", "Estado de existencias"],
        ["faltantes", "Unidades faltantes"]
      );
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
        if (!stockValido) return "";
        if (stock === 0) return "Agotado";
        if (stock <= minimo) return "Stock bajo";
        return "Disponible";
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

      } catch (err) {
        console.error(err);
        alert("No se pudo generar el reporte Excel.");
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
          onClick={() => void exportarReporte("csv")}
          className="rounded-xl bg-[#d9a441] px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-40"
        >
          Descargar reporte CSV
        </button>

        <button
          type="button"
          disabled={cargando || !!error || visibles.length === 0}
          onClick={() => void exportarReporte("xlsx")}
          className="rounded-xl border border-[#d9a441]/50 bg-[#39423b] px-4 py-3 font-semibold text-[#d9a441] hover:bg-[#434d45] disabled:opacity-40"
        >
          Descargar Excel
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