"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGet, SesionExpirada } from "@/lib/api";
import { getToken, decodeToken, clearSession } from "@/lib/auth";
import type { ProductoAPI, InventarioAPI, SucursalAPI } from "@/lib/api";

type Tipo = "IN" | "OUT" | "ADJUSTMENT";

const TITULOS: Record<Tipo, string> = {
  IN: "Entrada de mercancia",
  OUT: "Salida de mercancia",
  ADJUSTMENT: "Ajuste de inventario"
};

export default function MovementForm({ tipo }: { tipo: Tipo }) {
  const router = useRouter();

  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [inventario, setInventario] = useState<InventarioAPI[]>([]);
  const [sucursal, setSucursal] = useState<SucursalAPI | null>(null);
  const [producto, setProducto] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [actualizar, setActualizar] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function cargar() {
      setCargando(true);
      setError("");
      setMensaje("");
      setSucursal(null);
      setProductos([]);
      setInventario([]);

      try {
        const token = getToken();
        const sesion = token ? decodeToken(token) : null;

        if (!token || !sesion) {
          router.replace("/");
          return;
        }

        const usuario = await apiGet<{ branch_id: number | null }>(
          `/users/${sesion.sub}`, token, controller.signal
        );

        const id = Number(usuario.branch_id);

        if (!Number.isSafeInteger(id) || id <= 0) {
          throw new Error("No tienes una sucursal asignada.");
        }

        const [p, i, s] = await Promise.all([
          apiGet<ProductoAPI[]>("/products", token, controller.signal),
          apiGet<InventarioAPI[]>(
            `/inventory/branch/${id}`, token, controller.signal
          ),
          apiGet<SucursalAPI>(
            `/branches/${id}`, token, controller.signal
          )
        ]);

        if (s.status !== "ACTIVE") {
          throw new Error("La sucursal no esta activa.");
        }

        if (!controller.signal.aborted) {
          setProductos(p.filter(x => x.status === "ACTIVE"));
          setInventario(i.filter(x => Number(x.branch_id) === id));
          setSucursal(s);
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        setError(err instanceof Error ? err.message : "Error de conexion.");
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    }

    void cargar();
    return () => controller.abort();
  }, [router, actualizar]);

  const registro = inventario.find(
    x => Number(x.product_id) === Number(producto)
  );

  const stock = Number(registro?.stock ?? 0);
  const unidades = Number(cantidad);

  const resultado =
    tipo === "IN" ? stock + unidades :
    tipo === "OUT" ? stock - unidades :
    unidades;

  const valido =
    !!sucursal &&
    productos.some(p => String(p.product_id) === producto) &&
    cantidad.trim() !== "" &&
    Number.isSafeInteger(unidades) &&
    unidades >= (tipo === "ADJUSTMENT" ? 0 : 1) &&
    Number.isSafeInteger(resultado) &&
    resultado >= 0 &&
    motivo.trim().length >= 3;

  const campo =
    "w-full rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";

  function limpiar() {
    setProducto("");
    setCantidad("");
    setMotivo("");
    setMensaje("");
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{TITULOS[tipo]}</h1>
        <p className="mt-2 text-gray-400">
          Control de movimientos de inventario
        </p>
      </div>

      <button
        disabled={cargando}
        onClick={() => setActualizar(n => n + 1)}
        className="rounded-md border border-gray-700 bg-[#39423b] px-4 py-2 text-sm disabled:opacity-40"
      >
        Actualizar informacion
      </button>

      {cargando ? (
        <p>Cargando productos y existencias...</p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <form
          className="max-w-3xl space-y-5 rounded-xl border border-gray-800 bg-[#2a302b] p-6"
          onSubmit={e => {
            e.preventDefault();
            if (!valido) return;
            setMensaje(
              "Movimiento validado. El registro real permanece pendiente de autorizacion del equipo."
            );
          }}
        >
          <div>
            <label className="mb-2 block text-sm">Sucursal</label>
            <input
              className={campo}
              value={sucursal?.name ?? ""}
              readOnly
            />
          </div>

          <label className="block">
            <span className="mb-2 block text-sm">Producto *</span>
            <select
              required
              className={campo}
              value={producto}
              onChange={e => {
                setProducto(e.target.value);
                setMensaje("");
              }}
            >
              <option value="">Seleccionar producto</option>
              {productos.map(p => (
                <option key={p.product_id} value={p.product_id}>
                  {p.name} - {p.presentation}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-black/30 p-5">
              <p className="text-sm text-gray-400">Existencias actuales</p>
              <p className="mt-2 text-3xl font-bold tracking-tight">
                {producto ? stock : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-black/30 p-5">
              <p className="text-sm text-gray-400">Existencias resultantes</p>
              <p className={`mt-2 text-3xl font-bold tracking-tight ${
                resultado < 0 ? "text-red-400" : "text-[#d9a441]"
              }`}>
                {producto && cantidad !== "" ? resultado : "—"}
              </p>
            </div>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm">
              {tipo === "ADJUSTMENT" ? "Cantidad final" : "Cantidad"} *
            </span>
            <input
              required
              className={campo}
              type="number"
              min={tipo === "ADJUSTMENT" ? 0 : 1}
              step="1"
              value={cantidad}
              onChange={e => {
                setCantidad(e.target.value);
                setMensaje("");
              }}
            />
          </label>

          {tipo === "OUT" && resultado < 0 && (
            <p className="text-sm text-red-400">
              No hay existencias suficientes.
            </p>
          )}

          <label className="block">
            <span className="mb-2 block text-sm">Motivo *</span>
            <textarea
              required
              minLength={3}
              className={campo}
              rows={4}
              value={motivo}
              onChange={e => {
                setMotivo(e.target.value);
                setMensaje("");
              }}
              placeholder="Describe el motivo del movimiento"
            />
          </label>

          <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/10 p-4 text-sm text-yellow-200">
            Formulario en modo de validacion. No modifica la base de datos.
          </div>

          {mensaje && (
            <p role="status" className="rounded-xl bg-[#2a302b] p-4">
              {mensaje}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!valido}
              className="rounded-xl bg-[#d9a441] px-6 py-3 font-semibold text-black disabled:opacity-40"
            >
              Validar movimiento
            </button>

            <button
              type="button"
              onClick={limpiar}
              className="rounded-xl border border-gray-800 px-6 py-3"
            >
              Limpiar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}