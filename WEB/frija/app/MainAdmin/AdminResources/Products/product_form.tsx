"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";
import {
  apiGet,
  CategoriaAPI,
  esCancelacion,
  MarcaAPI,
  ProductoAPI,
  SesionExpirada,
} from "@/lib/api";

const LISTA = "/MainAdmin/AdminResources/Products";

const ESTADOS: { valor: string; etiqueta: string }[] = [
  { valor: "ACTIVE", etiqueta: "Activo" },
  { valor: "INACTIVE", etiqueta: "Inactivo" },
  { valor: "DISCONTINUED", etiqueta: "Descontinuado" },
];

// Sugerencias para el campo libre "Presentación".
const PRESENTACIONES = ["Bottle", "Can", "Keg", "Pack"];

// Los números se editan como texto y se convierten al guardar.
interface Formulario {
  name: string;
  brand_id: string;
  category_id: string;
  presentation: string;
  content_ml: string;
  alcohol_content: string;
  sale_price: string;
  status: string;
}

const VACIO: Formulario = {
  name: "",
  brand_id: "",
  category_id: "",
  presentation: "",
  content_ml: "",
  alcohol_content: "",
  sale_price: "",
  status: "ACTIVE",
};

interface Opcion {
  id: number;
  nombre: string;
  activa: boolean;
}

// Mensajes de la API traducidos para el usuario.
const MENSAJES_API: Record<string, string> = {
  "Only ADMIN can modify products":
    "Solo un administrador puede agregar o modificar productos.",
  "Brand does not exist": "La marca seleccionada no existe.",
  "Category does not exist": "La categoría seleccionada no existe.",
  "name is required": "El nombre es obligatorio.",
  "presentation is required": "La presentación es obligatoria.",
  "alcohol_content must be 99.99 or less":
    "El contenido de alcohol no puede pasar de 99.99%.",
  "content_ml must be 65535 or less": "El contenido no puede pasar de 65,535 ml.",
};

const estiloInput =
  "w-full bg-[#4c514d] text-white text-sm px-4 py-2.5 rounded-lg border border-transparent focus:border-[#d9a441] focus:outline-none transition-colors";

const estiloSelect =
  "w-full bg-[#d9a441] hover:bg-[#e3b14f] text-[#1f2420] text-sm font-medium px-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors cursor-pointer";

interface Props {
  // Sin id se crea un producto nuevo; con id se edita el existente.
  id?: string;
}

export default function FormularioProducto({ id }: Props) {
  const router = useRouter();
  const editando = id !== undefined;

  const [form, setForm] = useState<Formulario | null>(null);
  const [marcas, setMarcas] = useState<Opcion[]>([]);
  const [categorias, setCategorias] = useState<Opcion[]>([]);
  const [errorCarga, setErrorCarga] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  // Cargar marcas, categorías y, al editar, el producto.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    Promise.all([
      apiGet<MarcaAPI[]>("/brands", token, signal),
      apiGet<CategoriaAPI[]>("/categories", token, signal),
      editando
        ? apiGet<ProductoAPI>(`/products/${id}`, token, signal)
        : Promise.resolve(null),
    ])
      .then(([listaMarcas, listaCategorias, producto]) => {
        setMarcas(
          listaMarcas.map((m) => ({
            id: m.brand_id,
            nombre: m.name,
            activa: m.status === "ACTIVE",
          }))
        );
        setCategorias(
          listaCategorias.map((c) => ({
            id: c.category_id,
            nombre: c.name,
            activa: c.status === "ACTIVE",
          }))
        );

        setForm(
          producto
            ? {
                name: producto.name,
                brand_id: String(producto.brand_id),
                category_id: String(producto.category_id),
                presentation: producto.presentation,
                content_ml: String(producto.content_ml),
                alcohol_content: producto.alcohol_content,
                sale_price: producto.sale_price,
                status: producto.status,
              }
            : VACIO
        );
      })
      .catch((err) => {
        if (esCancelacion(err)) return;
        if (err instanceof SesionExpirada) {
          clearSession();
          router.replace("/");
          return;
        }
        setErrorCarga(
          err instanceof Error ? err.message : "No se pudo cargar el producto."
        );
      });

    return () => controller.abort();
  }, [editando, id, router]);

  const cambiar = (campo: keyof Formulario, valor: string) => {
    setForm((prev) => (prev ? { ...prev, [campo]: valor } : prev));
    if (error) setError("");
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const token = getToken();
    if (!token) {
      router.replace("/");
      return;
    }

    const contenido = Number(form.content_ml);
    const alcohol = Number(form.alcohol_content);
    const precio = Number(form.sale_price);

    if (!Number.isInteger(contenido) || contenido < 1) {
      setError("El contenido debe ser un número entero de mililitros.");
      return;
    }
    if (!Number.isFinite(alcohol) || !Number.isFinite(precio)) {
      setError("Revisa el contenido de alcohol y el precio.");
      return;
    }

    const datos = {
      name: form.name.trim(),
      brand_id: Number(form.brand_id),
      category_id: Number(form.category_id),
      presentation: form.presentation.trim(),
      content_ml: contenido,
      alcohol_content: alcohol,
      sale_price: precio,
      status: form.status,
    };

    setEnviando(true);
    setError("");

    try {
      const respuesta = await fetch(
        editando ? `${API_URL}/products/${id}` : `${API_URL}/products`,
        {
          method: editando ? "PATCH" : "POST",
          headers: authHeaders(token),
          body: JSON.stringify(datos),
        }
      );

      if (respuesta.status === 401) {
        clearSession();
        router.replace("/");
        return;
      }

      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        const mensaje: string | undefined = resultado.error;
        throw new Error(
          (mensaje && MENSAJES_API[mensaje]) ||
            mensaje ||
            "No se pudieron guardar los cambios."
        );
      }

      router.push(LISTA);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron guardar los cambios."
      );
      setEnviando(false);
    }
  };

  // Opciones de un catálogo: las activas, más la actual aunque esté inactiva
  // para no cambiarla sin querer al editar.
  const opciones = (lista: Opcion[], actual: string) =>
    lista
      .filter((o) => o.activa || String(o.id) === actual)
      .map((o) => (
        <option key={o.id} value={o.id}>
          {o.nombre}
          {o.activa ? "" : " (inactiva)"}
        </option>
      ));

  const titulo = editando ? "Modificar Producto" : "Agregar Producto";

  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      {/* BARRA SUPERIOR CLARA DE LA VISTA */}
      <div className="w-full bg-[#f4f1ec] text-[#1f2420] px-8 py-3.5 border-b border-black/10 flex items-center justify-between">
        <h1 className="text-lg font-medium tracking-tight">{titulo}</h1>

        <p className="text-sm italic text-gray-500">
          <Link href={LISTA} className="hover:text-[#b8862a] transition-colors">
            Productos
          </Link>{" "}
          &gt; {editando ? form?.name ?? "..." : "Nuevo"}
        </p>
      </div>

      <main className="flex-1 p-8 max-w-6xl mx-auto w-full">
        {errorCarga ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-red-400">{errorCarga}</p>
            <Link
              href={LISTA}
              className="text-sm text-gray-300 hover:text-[#d9a441] transition-colors"
            >
              &larr; Volver a Productos
            </Link>
          </div>
        ) : !form ? (
          <p className="text-sm text-gray-400">Cargando...</p>
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-10 mt-2">
            {/* BLOQUE 1: Nombre, marca y categoría */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-200 mb-2">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => cambiar("name", e.target.value)}
                  className={estiloInput}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brand_id" className="block text-sm font-medium text-gray-200 mb-2">
                    Marca <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="brand_id"
                    required
                    value={form.brand_id}
                    onChange={(e) => cambiar("brand_id", e.target.value)}
                    className={estiloSelect}
                  >
                    <option value="" disabled>
                      Seleccionar
                    </option>
                    {opciones(marcas, form.brand_id)}
                  </select>
                </div>

                <div>
                  <label htmlFor="category_id" className="block text-sm font-medium text-gray-200 mb-2">
                    Categoría <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="category_id"
                    required
                    value={form.category_id}
                    onChange={(e) => cambiar("category_id", e.target.value)}
                    className={estiloSelect}
                  >
                    <option value="" disabled>
                      Seleccionar
                    </option>
                    {opciones(categorias, form.category_id)}
                  </select>
                </div>
              </div>
            </div>

            {/* BLOQUE 2: Presentación, contenido, alcohol y precio */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="presentation" className="block text-sm font-medium text-gray-200 mb-2">
                    Presentación <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="presentation"
                    type="text"
                    required
                    maxLength={30}
                    list="presentaciones"
                    value={form.presentation}
                    onChange={(e) => cambiar("presentation", e.target.value)}
                    className={estiloInput}
                  />
                  <datalist id="presentaciones">
                    {PRESENTACIONES.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="content_ml" className="block text-sm font-medium text-gray-200 mb-2">
                    Contenido (ml) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="content_ml"
                    type="number"
                    required
                    min={1}
                    max={65535}
                    step={1}
                    value={form.content_ml}
                    onChange={(e) => cambiar("content_ml", e.target.value)}
                    className={estiloInput}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="alcohol_content" className="block text-sm font-medium text-gray-200 mb-2">
                    Alcohol (%) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="alcohol_content"
                    type="number"
                    required
                    min={0}
                    max={99.99}
                    step={0.01}
                    value={form.alcohol_content}
                    onChange={(e) => cambiar("alcohol_content", e.target.value)}
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="sale_price" className="block text-sm font-medium text-gray-200 mb-2">
                    Precio de venta ($) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="sale_price"
                    type="number"
                    required
                    min={0}
                    step={0.01}
                    value={form.sale_price}
                    onChange={(e) => cambiar("sale_price", e.target.value)}
                    className={estiloInput}
                  />
                </div>
              </div>
            </div>

            {/* BLOQUE 3: Estado y botones */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
              <div className="w-full md:w-1/4">
                {editando && (
                  <>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-200 mb-2">
                      Estado <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="status"
                      value={form.status}
                      onChange={(e) => cambiar("status", e.target.value)}
                      className={estiloSelect}
                    >
                      {ESTADOS.map((s) => (
                        <option key={s.valor} value={s.valor}>
                          {s.etiqueta}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <div className="flex flex-col items-end gap-3">
                {error && (
                  <p role="alert" className="text-sm font-medium text-red-400">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => router.push(LISTA)}
                    className="text-sm font-medium text-gray-200 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={enviando}
                    className="bg-[#d9a441] hover:bg-[#e3b14f] disabled:opacity-60 text-[#1f2420] font-medium text-sm px-8 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                  >
                    {enviando
                      ? "Guardando..."
                      : editando
                        ? "Guardar cambios"
                        : "+ Agregar"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
