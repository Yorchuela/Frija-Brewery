"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { API_URL, authHeaders, clearSession, decodeToken, getToken } from "@/lib/auth";
import {
  apiGet,
  ClienteAPI,
  esCancelacion,
  InventarioAPI,
  ProductoAPI,
  SesionExpirada,
} from "@/lib/api";

interface Producto {
  id: number;
  nombre: string;
  unidad: string;
  centavos: number; // precio de venta en centavos (sin errores de float)
  imagen: string | null; // URL externa, o null para el icono de cerveza
  existencias: number | null; // stock en la sucursal del vendedor; null = desconocido
}

/** Sin existencias en la sucursal del vendedor (si no se pudo saber, no se marca). */
const estaAgotado = (p: Producto) => p.existencias !== null && p.existencias <= 0;

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

interface Cliente {
  id: number;
  nombre: string;
}

type MetodoPago = "CASH" | "CARD" | "TRANSFER";

const METODOS_PAGO: { valor: MetodoPago; etiqueta: string }[] = [
  { valor: "CASH", etiqueta: "Efectivo" },
  { valor: "CARD", etiqueta: "Tarjeta" },
  { valor: "TRANSFER", etiqueta: "Transferencia" },
];

// Mismo IVA y mismo redondeo que SaleCalculator en la API: si el total no
// coincide al centavo con el suyo, la API rechaza el pago.
const IVA_PORCENTAJE = 16;

/** "35.00" (DECIMAL de la API) -> 3500 */
const aCentavos = (valor: string) => Math.round(Number(valor) * 100);

const formatoMoneda = (centavos: number) =>
  (centavos / 100).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
  });

// sale_details.quantity es SMALLINT UNSIGNED: la API no acepta más por producto.
const MAX_CANTIDAD = 65535;

const limitarCantidad = (valor: number) =>
  Math.min(MAX_CANTIDAD, Math.max(1, Math.trunc(valor)));

/**
 * Cantidad editable a mano. Mientras se escribe se guarda el texto tal cual
 * (puede quedar vacío un momento); al salir del campo o con Enter se fija
 * un número válido entre 1 y MAX_CANTIDAD.
 */
function CampoCantidad({
  cantidad,
  nombre,
  onCambio,
}: {
  cantidad: number;
  nombre: string;
  onCambio: (cantidad: number) => void;
}) {
  // null = no se está editando: se muestra la cantidad del carrito
  const [borrador, setBorrador] = useState<string | null>(null);

  const confirmar = () => {
    const valor = Number(borrador);
    if (borrador !== null && borrador !== "" && valor > 0) {
      onCambio(valor);
    }
    setBorrador(null);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={`Cantidad de ${nombre}`}
      value={borrador ?? String(cantidad)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        // Solo dígitos; el total se actualiza mientras se escribe
        const texto = e.target.value.replace(/\D/g, "").slice(0, 5);
        setBorrador(texto);
        if (texto !== "" && Number(texto) > 0) onCambio(Number(texto));
      }}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="w-10 h-5 text-center text-xs rounded bg-[#d9d9d2] border border-transparent outline-none focus:border-[#d9a441] focus:bg-white"
    />
  );
}

/** Mensajes de la API traducidos para el vendedor. */
function mensajeVenta(error: string): string {
  let m = error.match(
    /^Insufficient stock for (.+): (\d+) available, (\d+) requested$/
  );
  if (m) return `No hay suficiente ${m[1]}: quedan ${m[2]}, pediste ${m[3]}.`;

  m = error.match(/^Payments add up to (.+) but the sale total is (.+)$/);
  if (m) {
    return `Los pagos suman $${m[1]} y el total es $${m[2]}. Recarga la página por si cambió algún precio.`;
  }

  m = error.match(/^(.+) is not available for sale$/);
  if (m) return `${m[1]} ya no está a la venta.`;

  const conocidos: Record<string, string> = {
    "Customer not found or inactive": "El cliente no existe o está inactivo.",
    "Seller has no branch assigned":
      "Tu usuario no tiene sucursal asignada; contacta al administrador.",
    "Seller branch is not active": "Tu sucursal no está activa.",
    "Seller not found or inactive": "Tu usuario de vendedor no está activo.",
    "Only SALES users can register sales":
      "Solo los vendedores pueden registrar ventas.",
    "The inventory server of this branch is read-only; the sale was not registered":
      "El inventario de la sucursal no está disponible; intenta más tarde.",
  };
  return conocidos[error] ?? error;
}

/* ICONOS */
/**
 * Imagen del producto (URL externa). Sin imagen, o si el enlace no carga,
 * muestra el icono de cerveza con las mismas medidas.
 */
function ImagenProducto({
  url,
  nombre,
  className = "",
}: {
  url: string | null;
  nombre: string;
  className?: string;
}) {
  const [rota, setRota] = useState(false);

  if (!url || rota) {
    return <IconoCerveza className={className} />;
  }

  return (
    // Imagen de cualquier dominio: <img> en vez de next/image
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={nombre}
      loading="lazy"
      onError={() => setRota(true)}
      className={`${className} object-contain`}
    />
  );
}

function IconoCerveza({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 22c-3-6 2-12 8-10 3-5 11-5 14 0 6-3 12 2 10 8" />
      <path d="M12 22h32v32a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V22Z" />
      <path d="M44 28h6a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-6" />
      <path d="M22 32v18M32 32v18" />
    </svg>
  );
}

function IconoBote({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Zm4 2v8h2v-8h-2Zm4 0v8h2v-8h-2Z" />
    </svg>
  );
}

function IconoUsuario({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7H4Z" />
    </svg>
  );
}

export default function NuevaVentaPage() {
  const router = useRouter();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  // "" = público general (la venta se guarda con customer_id null)
  const [clienteId, setClienteId] = useState("");
  const [metodoPago, setMetodoPago] = useState<MetodoPago>("CASH");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(
    null
  );

  // Clientes activos (GET /customers). Si fallan, se puede vender a público general.
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const controller = new AbortController();

    apiGet<ClienteAPI[]>("/customers", token, controller.signal)
      .then((lista) =>
        setClientes(
          lista
            .filter((c) => c.status === "ACTIVE")
            .map((c) => ({
              id: c.user_id,
              nombre: [c.first_name, c.paternal_last_name, c.maternal_last_name]
                .filter(Boolean)
                .join(" "),
            }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
        )
      )
      .catch((err) => {
        if (esCancelacion(err) || err instanceof SesionExpirada) return;
        setAviso({
          tipo: "error",
          texto: "No se pudieron cargar los clientes; puedes vender a público general.",
        });
      });

    return () => controller.abort();
  }, []);

  // Productos reales de la base (GET /products); solo los activos se venden.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    // Existencias de la sucursal del vendedor: su cuenta (GET /users/{id}) dice
    // cuál es, y GET /inventory/branch/{id} trae el stock de cada producto.
    // Si algo falla, null = no se sabe (no se marca nada como agotado).
    const usuarioId = decodeToken(token)?.sub;
    const existenciasSucursal: Promise<Map<number, number> | null> = usuarioId
      ? apiGet<{ branch_id: number | null }>(`/users/${usuarioId}`, token, signal)
          .then((usuario) =>
            usuario.branch_id
              ? apiGet<InventarioAPI[]>(`/inventory/branch/${usuario.branch_id}`, token, signal)
              : null
          )
          .then((filas) =>
            filas === null
              ? null
              : new Map(filas.map((f) => [Number(f.product_id), Number(f.stock)]))
          )
          .catch((err) => {
            if (err instanceof SesionExpirada || esCancelacion(err)) throw err;
            return null;
          })
      : Promise.resolve(null);

    Promise.all([apiGet<ProductoAPI[]>("/products", token, signal), existenciasSucursal])
      .then(([lista, stock]) => {
        setProductos(
          lista
            .filter((p) => p.status === "ACTIVE")
            .map((p) => ({
              id: p.product_id,
              nombre: p.name,
              unidad: `${p.presentation} · ${p.content_ml} ml`,
              // DECIMAL llega como string ("35.00") para no perder precisión
              centavos: aCentavos(p.sale_price),
              imagen: p.image_url || null,
              // Sin fila de inventario en la sucursal = 0 (nunca lo ha tenido)
              existencias: stock === null ? null : (stock.get(p.product_id) ?? 0),
            }))
        );
      })
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los productos."
        );
      })
      .finally(() => setCargando(false));

    return () => controller.abort();
  }, [router]);

  const agregarProducto = (producto: Producto) => {
    setCarrito((prev) => {
      const existente = prev.find((i) => i.producto.id === producto.id);
      if (existente) {
        return prev.map((i) =>
          i.producto.id === producto.id
            ? { ...i, cantidad: i.cantidad + 1 }
            : i
        );
      }
      return [...prev, { producto, cantidad: 1 }];
    });
  };

  const fijarCantidad = (id: number, cantidad: number) => {
    setCarrito((prev) =>
      prev.map((i) =>
        i.producto.id === id ? { ...i, cantidad: limitarCantidad(cantidad) } : i
      )
    );
  };

  const cambiarCantidad = (id: number, delta: number) => {
    const item = carrito.find((i) => i.producto.id === id);
    if (item) fijarCantidad(id, item.cantidad + delta);
  };

  const quitarProducto = (id: number) => {
    setCarrito((prev) => prev.filter((i) => i.producto.id !== id));
  };

  // Todo en centavos enteros, con el redondeo de SaleCalculator::totals()
  const { subtotal, iva, total } = useMemo(() => {
    const sub = carrito.reduce(
      (acc, i) => acc + i.producto.centavos * i.cantidad,
      0
    );
    const impuesto = Math.floor((sub * IVA_PORCENTAJE + 50) / 100);
    return { subtotal: sub, iva: impuesto, total: sub + impuesto };
  }, [carrito]);

  const registrarVenta = async () => {
    if (carrito.length === 0 || enviando) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    setEnviando(true);
    setAviso(null);

    try {
      // Precios, IVA, sucursal y vendedor los pone la API; aquí solo qué y cómo se paga
      const respuesta = await fetch(`${API_URL}/sales`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({
          customer_id: clienteId === "" ? null : Number(clienteId),
          items: carrito.map((i) => ({
            product_id: i.producto.id,
            quantity: i.cantidad,
          })),
          payments: [{ method: metodoPago, amount: total / 100 }],
        }),
      });

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        setAviso({
          tipo: "error",
          texto: mensajeVenta(resultado.error ?? "No se pudo registrar la venta."),
        });
        return;
      }

      setAviso({
        tipo: "ok",
        texto: `Venta #${resultado.ID} registrada por ${formatoMoneda(total)}.`,
      });
      setCarrito([]);
      setClienteId("");
      setMetodoPago("CASH");
    } catch {
      setAviso({
        tipo: "error",
        texto: "No hay conexión con el servidor; la venta no se registró.",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f1ec] text-[#1c1c1a] font-sans">
      <main className="max-w-7xl mx-auto w-full p-8">
        {/* TÍTULO Y RUTA DE ACCESO */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Nueva Venta</h1>
          <p className="text-xs italic text-gray-600 mt-1 ml-1">
            <Link
              href="/MainSeller"
              className="hover:text-[#d9a441] transition-colors"
            >
              Punto de Venta
            </Link>{" "}
            &gt;&gt; Nueva Venta
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* PRODUCTOS */}
          <section
            aria-label="Productos"
            className="flex-1 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 w-full"
          >
            {cargando && (
              <p className="col-span-full text-sm italic text-gray-600">
                Cargando productos...
              </p>
            )}

            {!cargando && error && (
              <p className="col-span-full text-sm text-red-700">{error}</p>
            )}

            {!cargando && !error && productos.length === 0 && (
              <p className="col-span-full text-sm italic text-gray-600">
                No hay productos activos registrados.
              </p>
            )}

            {productos.map((producto) => {
              const enCarrito = carrito.some(
                (i) => i.producto.id === producto.id
              );
              const agotado = estaAgotado(producto);
              return (
                <button
                  key={producto.id}
                  type="button"
                  onClick={() => agregarProducto(producto)}
                  // Agotado en la sucursal: la API rechazaría la venta
                  disabled={agotado}
                  aria-label={agotado ? `${producto.nombre} (agotado)` : undefined}
                  className={`group relative h-36 rounded-sm p-3 flex flex-col items-center justify-between text-center transition-colors ${
                    agotado
                      ? "bg-[#d9d9d2] opacity-60 cursor-not-allowed"
                      : enCarrito
                        ? "bg-[#f7ebcf]"
                        : "bg-[#d9d9d2] hover:bg-[#f7ebcf]"
                  }`}
                >
                  {agotado && (
                    <span className="absolute top-2 left-2 rounded-sm bg-red-700 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                      Agotado
                    </span>
                  )}
                  <ImagenProducto
                    url={producto.imagen}
                    nombre={producto.nombre}
                    className={`w-16 h-16 transition-colors ${
                      enCarrito
                        ? "text-[#f0a830]"
                        : "text-[#1c1c1a] group-hover:text-[#f0a830]"
                    }`}
                  />
                  <span className="flex flex-col leading-tight">
                    <span className="text-sm">{producto.nombre}</span>
                    <span className="text-[9px] text-gray-600">
                      {producto.unidad}
                    </span>
                    <span className="text-[10px] font-medium">
                      {formatoMoneda(producto.centavos)}
                    </span>
                  </span>
                </button>
              );
            })}
          </section>

          {/* CARRITO + REGISTRAR */}
          <aside className="w-full lg:w-[380px] shrink-0 flex flex-col items-center gap-6">
            <div className="w-full bg-[#d9d9d2] rounded-md overflow-hidden flex flex-col min-h-[540px]">
              <div className="bg-[#f3e8cc] px-4 py-2 text-sm italic font-medium">
                Carrito de compra
              </div>

              {/* Encabezados */}
              <div className="grid grid-cols-[1fr_90px_70px_24px] gap-2 px-4 pt-2 text-[10px] text-gray-700">
                <span className="pl-12">Producto</span>
                <span className="text-center">Cantidad</span>
                <span className="text-right">Total</span>
                <span />
              </div>

              {/* Items */}
              <ul className="flex-1 flex flex-col gap-2 p-3">
                {carrito.length === 0 && (
                  <li className="text-center text-xs text-gray-600 mt-6">
                    Selecciona un producto para agregarlo
                  </li>
                )}

                {carrito.map(({ producto, cantidad }) => (
                  <li
                    key={producto.id}
                    className="grid grid-cols-[1fr_90px_70px_24px] gap-2 items-center bg-[#c9c9c1] rounded-md px-2 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ImagenProducto
                        url={producto.imagen}
                        nombre={producto.nombre}
                        className="w-8 h-8 shrink-0"
                      />
                      <div className="leading-tight min-w-0">
                        <p className="text-[11px] italic font-medium truncate">
                          {producto.nombre}
                        </p>
                        <p className="text-[8px] italic text-gray-600">
                          {formatoMoneda(producto.centavos)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        aria-label={`Disminuir cantidad de ${producto.nombre}`}
                        onClick={() => cambiarCantidad(producto.id, -1)}
                        className="w-4 h-4 rounded-full bg-[#1c1c1a] text-white text-[8px] leading-none flex items-center justify-center hover:bg-[#d9a441] hover:text-[#120f0d] transition-colors"
                      >
                        ◀
                      </button>
                      <CampoCantidad
                        cantidad={cantidad}
                        nombre={producto.nombre}
                        onCambio={(valor) => fijarCantidad(producto.id, valor)}
                      />
                      <button
                        type="button"
                        aria-label={`Aumentar cantidad de ${producto.nombre}`}
                        onClick={() => cambiarCantidad(producto.id, 1)}
                        className="w-4 h-4 rounded-full bg-[#1c1c1a] text-white text-[8px] leading-none flex items-center justify-center hover:bg-[#d9a441] hover:text-[#120f0d] transition-colors"
                      >
                        ▶
                      </button>
                    </div>

                    <span className="text-right text-xs">
                      {formatoMoneda(producto.centavos * cantidad)}
                    </span>

                    <button
                      type="button"
                      aria-label={`Quitar ${producto.nombre}`}
                      onClick={() => quitarProducto(producto.id)}
                      className="hover:text-red-700 transition-colors"
                    >
                      <IconoBote className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Totales */}
              <div className="px-4 pb-3 text-right text-[10px] text-gray-700 leading-snug">
                <p className="flex justify-end gap-6">
                  <span>Subtotal:</span>
                  <span className="w-20">{formatoMoneda(subtotal)}</span>
                </p>
                <p className="flex justify-end gap-6">
                  <span>IVA(16%):</span>
                  <span className="w-20">{formatoMoneda(iva)}</span>
                </p>
                <p className="flex justify-end gap-6 mt-1 text-sm italic font-semibold text-[#1c1c1a]">
                  <span>Total:</span>
                  <span className="w-20">{formatoMoneda(total)}</span>
                </p>
              </div>

              {/* Cliente */}
              <div className="mx-3 mb-3 bg-[#c9c9c1] rounded-md px-3 py-2 flex items-center gap-2">
                <IconoUsuario className="w-5 h-5" />
                <label htmlFor="cliente" className="text-[10px] italic">
                  Cliente
                </label>
                <select
                  id="cliente"
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                  className="flex-1 min-w-0 bg-[#d9d9d2] rounded-full px-3 py-0.5 text-[10px] outline-none"
                >
                  <option value="">Público general</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {/* Método de pago: se paga el total completo al vender */}
              <div className="mx-3 mb-3 bg-[#c9c9c1] rounded-md px-3 py-2 flex items-center gap-2">
                <label htmlFor="metodo-pago" className="text-[10px] italic">
                  Pago
                </label>
                <select
                  id="metodo-pago"
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value as MetodoPago)}
                  className="flex-1 min-w-0 bg-[#d9d9d2] rounded-full px-3 py-0.5 text-[10px] outline-none"
                >
                  {METODOS_PAGO.map((m) => (
                    <option key={m.valor} value={m.valor}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {aviso && (
              <p
                role={aviso.tipo === "error" ? "alert" : "status"}
                className={`w-full text-center text-xs rounded-md px-3 py-2 ${
                  aviso.tipo === "ok"
                    ? "bg-[#d7ebdf] text-[#2f6b4f]"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {aviso.texto}
              </p>
            )}

            <button
              type="button"
              onClick={registrarVenta}
              disabled={carrito.length === 0 || enviando}
              className="bg-[#2f6b4f] text-white font-medium rounded-md px-10 py-4 hover:bg-[#d9a441] hover:text-[#120f0d] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#2f6b4f] disabled:hover:text-white transition-colors"
            >
              {enviando ? "Registrando..." : "Registrar Venta"}
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
