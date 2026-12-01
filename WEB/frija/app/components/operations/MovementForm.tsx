"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../ToastProvider";
import FrijaSkeleton from "../FrijaSkeleton";
import { apiGet, SesionExpirada } from "@/lib/api";
import { getToken, decodeToken, clearSession } from "@/lib/auth";
import type { ProductoAPI, InventarioAPI, SucursalAPI } from "@/lib/api";

type Tipo = "IN" | "OUT" | "ADJUSTMENT";

const TITULOS: Record<Tipo, string> = {
  IN: "Entrada de mercancía",
  OUT: "Salida de mercancía",
  ADJUSTMENT: "Ajuste de inventario"
};

export default function MovementForm({ tipo }: { tipo: Tipo }) {
  const router = useRouter();
  const { notify } = useToast();

  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [inventario, setInventario] = useState<InventarioAPI[]>([]);
  const [sucursal, setSucursal] = useState<SucursalAPI | null>(null);
  const [producto, setProducto] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [actualizar, setActualizar] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function cargar() {
      setCargando(true);
      setError("");
      setMensaje("");
      setConfirmar(false);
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
          throw new Error("La sucursal no está activa.");
        }

        if (!controller.signal.aborted) {
          setProductos(p.filter(x => x.status === "ACTIVE"));
          setInventario(i.filter(x => Number(x.branch_id) === id));
          setSucursal(s);

          if (actualizar > 0) {
            notify({
              type: "info",
              title: "Inventario actualizado",
              message: "Los productos y existencias se consultaron correctamente."
            });
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }

        setError(err instanceof Error ? err.message : "Error de conexión.");

        if (actualizar > 0) {
          notify({
            type: "error",
            title: "Error de actualización",
            message: err instanceof Error
              ? err.message
              : "No se pudo consultar la información del inventario."
          });
        }
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    }

    void cargar();
    return () => controller.abort();
  }, [router, actualizar, notify]);

  const registro = inventario.find(
    x => Number(x.product_id) === Number(producto)
  );

  const seleccionado = productos.find(
    p => String(p.product_id) === producto
  );

  const stock = registro
    ? registro.stock == null || String(registro.stock).trim() === ""
      ? NaN
      : Number(registro.stock)
    : 0;

  const stockValido = Number.isSafeInteger(stock) && stock >= 0;
  const unidades = Number(cantidad);

  const resultado =
    tipo === "IN" ? stock + unidades :
    tipo === "OUT" ? stock - unidades :
    unidades;

  const valido =
    !cargando &&
    !error &&
    stockValido &&
    !!sucursal &&
    productos.some(p => String(p.product_id) === producto) &&
    cantidad.trim() !== "" &&
    Number.isSafeInteger(unidades) &&
    unidades >= (tipo === "ADJUSTMENT" ? 0 : 1) &&
    Number.isSafeInteger(resultado) &&
    resultado >= 0 &&
    motivo.trim().length >= 3 &&
    motivo.length <= 100;

  const campo =
    "w-full rounded-xl border border-gray-800 bg-[#414944] px-4 py-3 text-white outline-none focus:border-[#d9a441]";

  function limpiar() {
    if (producto || cantidad || motivo || mensaje) {
      notify({
        type: "info",
        title: "Formulario limpiado",
        message: "Los campos están listos para una nueva revisión."
      });
    }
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
        Actualizar información
      </button>

      {cargando ? (
        <FrijaSkeleton
          tipo="formulario"
          mensaje="Consultando productos y existencias..."
        />
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      ) : (
        <form
          className="max-w-3xl space-y-5 rounded-xl border border-gray-800 bg-[#2a302b] p-6"
          onSubmit={e => {
            e.preventDefault();

            if (!valido) {
              notify({
                type: "warning",
                title: "Revisa el formulario",
                message: "Comprueba los campos y las existencias disponibles."
              });
              return;
            }
            setMensaje("");
            setConfirmar(true);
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

            {productos.length === 0 && (
              <p className="mb-3 rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-200">
                No hay productos activos disponibles.
              </p>
            )}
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
                {producto ? stockValido ? stock : "No disponible" : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-black/30 p-5">
              <p className="text-sm text-gray-400">Existencias resultantes</p>
              <p className={`mt-2 text-3xl font-bold tracking-tight ${
                resultado < 0 ? "text-red-400" : "text-[#d9a441]"
              }`}>
                {producto && cantidad.trim() !== "" && stockValido && Number.isSafeInteger(resultado) ? resultado : "—"}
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
              maxLength={100}
              className={campo}
              rows={4}
              value={motivo}
              onChange={e => {
                setMotivo(e.target.value);
                setMensaje("");
              }}
              placeholder="Describe el motivo del movimiento"
            />
            <span className="mt-2 block text-right text-xs text-gray-400">
              {motivo.length}/100 caracteres
            </span>
          </label>

          <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/10 p-4 text-sm text-yellow-200">
            Modo de validación. Los movimientos revisados no modifican la base de datos.
          </div>

          {mensaje && (
            <p role="status" className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-green-300">
              {mensaje}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!valido}
              className="rounded-xl bg-[#d9a441] px-6 py-3 font-semibold text-black disabled:opacity-40"
            >
              Revisar movimiento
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

      {confirmar && valido && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Revisar movimiento"
            className="max-h-[85vh] w-full max-w-2xl space-y-5 overflow-auto rounded-xl border border-gray-700 bg-[#414944] p-6"
            onKeyDown={e => {
              if (e.key === "Escape") setConfirmar(false);
            }}
          >
            <div>
              <h2 className="text-xl font-bold text-[#d9a441]">
                Revisar movimiento
              </h2>

              <p className="mt-2 text-sm text-gray-300">
                Comprueba la información antes de confirmar.
              </p>
            </div>

            <div className="grid gap-3 rounded-xl bg-[#29312d] p-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-400">Producto</p>
                <p className="font-semibold">{seleccionado?.name}</p>
                <p className="text-sm text-gray-300">
                  {seleccionado?.presentation}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-400">Sucursal</p>
                <p className="font-semibold">{sucursal?.name}</p>
              </div>

              <div>
                <p className="text-sm text-gray-400">Movimiento</p>
                <p className="font-semibold">{TITULOS[tipo]}</p>
              </div>

              <div>
                <p className="text-sm text-gray-400">
                  {tipo === "ADJUSTMENT" ? "Cantidad final" : "Cantidad"}
                </p>
                <p className="font-semibold">{unidades} unidades</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#29312d] p-4">
                <p className="text-sm text-gray-400">Stock actual</p>
                <p className="mt-2 text-2xl font-bold">{stock}</p>
              </div>

              <div className="rounded-xl bg-[#29312d] p-4">
                <p className="text-sm text-gray-400">Variación</p>
                <p className={`mt-2 text-2xl font-bold ${
                  resultado < stock ? "text-red-300" :
                  resultado > stock ? "text-green-300" :
                  "text-gray-300"
                }`}>
                  {resultado > stock ? "+" : ""}
                  {resultado - stock}
                </p>
              </div>

              <div className="rounded-xl bg-[#29312d] p-4">
                <p className="text-sm text-gray-400">Stock resultante</p>
                <p className="mt-2 text-2xl font-bold text-[#d9a441]">
                  {resultado}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#29312d] p-4">
              <p className="mb-2 text-sm text-gray-400">Motivo</p>
              <p className="whitespace-pre-wrap break-words">
                {motivo.trim()}
              </p>
            </div>

            <p className="rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-200">
              Esta confirmación únicamente valida el formulario.
              No registra movimientos ni modifica existencias.
            </p>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                autoFocus
                type="button"
                onClick={() => setConfirmar(false)}
                className="rounded-xl border border-gray-700 px-5 py-3"
              >
                Volver
              </button>

              <button
                type="button"
                disabled={!valido}
                onClick={() => {
                  if (!valido) return;

                  setConfirmar(false);

                  notify({
                    type: "success",
                    title: "Revisión completada",
                    message: "El movimiento fue validado. No se modificó la base de datos."
                  });

                  setMensaje(
                    "Revisión completada correctamente. No se realizaron cambios en la base de datos."
                  );
                }}
                className="rounded-xl bg-[#d9a441] px-5 py-3 font-semibold text-black disabled:opacity-40"
              >
                Confirmar revisión
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}