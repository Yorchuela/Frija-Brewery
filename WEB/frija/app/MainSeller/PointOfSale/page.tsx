"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

interface Producto {
  id: number;
  nombre: string;
  unidad: string;
  precio: number;
}

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

const productos: Producto[] = Array.from({ length: 8 }, (_, i) => ({
  id: i + 1,
  nombre: `Producto ${i + 1}`,
  unidad: "Unidad: Cop",
  precio: 250,
}));

const clientes = ["Cliente_1", "Cliente_2", "Cliente_3"];

const TASA_IVA = 0.16;

const formatoMoneda = (valor: number) =>
  valor.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

/* ICONOS */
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
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [cliente, setCliente] = useState(clientes[0]);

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

  const cambiarCantidad = (id: number, delta: number) => {
    setCarrito((prev) =>
      prev.map((i) =>
        i.producto.id === id
          ? { ...i, cantidad: Math.max(1, i.cantidad + delta) }
          : i
      )
    );
  };

  const quitarProducto = (id: number) => {
    setCarrito((prev) => prev.filter((i) => i.producto.id !== id));
  };

  const { subtotal, iva, total } = useMemo(() => {
    const sub = carrito.reduce(
      (acc, i) => acc + i.producto.precio * i.cantidad,
      0
    );
    return { subtotal: sub, iva: sub * TASA_IVA, total: sub * (1 + TASA_IVA) };
  }, [carrito]);

  const registrarVenta = () => {
    if (carrito.length === 0) return;
    // TODO: enviar { cliente, carrito, subtotal, iva, total } al backend
    console.log("Venta registrada", { cliente, carrito, subtotal, iva, total });
    setCarrito([]);
  };

  return (
    <div className="min-h-screen bg-[#f3f1ec] text-[#1c1c1a] font-sans">
      <main className="max-w-7xl mx-auto w-full p-8">
        {/* TÍTULO Y RUTA DE ACCESO */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Nueva Venta</h1>
          <p className="text-xs italic text-gray-600 mt-1 ml-1">
            <Link
              href="/MainAdmin/PointOfSale"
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
            {productos.map((producto) => {
              const enCarrito = carrito.some(
                (i) => i.producto.id === producto.id
              );
              return (
                <button
                  key={producto.id}
                  type="button"
                  onClick={() => agregarProducto(producto)}
                  className={`group h-36 rounded-sm p-3 flex flex-col items-center justify-between text-center transition-colors ${
                    enCarrito
                      ? "bg-[#f7ebcf]"
                      : "bg-[#d9d9d2] hover:bg-[#f7ebcf]"
                  }`}
                >
                  <IconoCerveza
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
                      <IconoCerveza className="w-8 h-8 shrink-0" />
                      <div className="leading-tight min-w-0">
                        <p className="text-[11px] italic font-medium truncate">
                          {producto.nombre}
                        </p>
                        <p className="text-[8px] italic text-gray-600">
                          {formatoMoneda(producto.precio)}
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
                      <span className="w-4 text-center text-xs">{cantidad}</span>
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
                      {formatoMoneda(producto.precio * cantidad)}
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
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  className="flex-1 bg-[#d9d9d2] rounded-full px-3 py-0.5 text-[10px] outline-none"
                >
                  {clientes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={registrarVenta}
              disabled={carrito.length === 0}
              className="bg-[#2f6b4f] text-white font-medium rounded-md px-10 py-4 hover:bg-[#d9a441] hover:text-[#120f0d] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#2f6b4f] disabled:hover:text-white transition-colors"
            >
              Registrar Venta
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
