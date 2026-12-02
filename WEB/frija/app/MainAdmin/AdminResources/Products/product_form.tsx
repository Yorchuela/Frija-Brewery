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
  image_url: string;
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
  image_url: "",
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
  "image_url must be an http or https URL":
    "La imagen debe ser un enlace que empiece con http:// o https://.",
  "image_url must be 500 chars max": "El enlace de la imagen admite máximo 500 caracteres.",
};

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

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
  // Imagen guardada al abrir el formulario, para mandarla solo si cambió
  const [imagenOriginal, setImagenOriginal] = useState("");
  // Última URL que el navegador no pudo cargar (para avisar en la vista previa)
  const [imagenRota, setImagenRota] = useState<string | null>(null);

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
                image_url: producto.image_url ?? "",
                status: producto.status,
              }
            : VACIO
        );
        setImagenOriginal(producto?.image_url ?? "");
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
      // Solo si cambió: "" la quita (la API guarda NULL)
      ...(form.image_url.trim() !== imagenOriginal
        ? { image_url: form.image_url.trim() }
        : {}),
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

      // Next.js conserva esta pantalla oculta al volver a la lista: sin esto el
      // botón aparece congelado en "Guardando..." al reabrirla.
      setEnviando(false);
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
        <option key={o.id} value={o.id} className="bg-[#29312D] text-white">
          {o.nombre}
          {o.activa ? "" : " (inactiva)"}
        </option>
      ));

  const titulo = editando ? "Modificar Producto" : "Agregar Producto";
  const subtitulo = editando
    ? form?.name || "Actualiza los datos del producto"
    : "Registra un nuevo producto en el sistema";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      {/* Ventana flotante */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        {/* Encabezado */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              {editando ? "✎" : "+"}
            </div>

            <div>
              <h1 className="text-xl font-semibold">{titulo}</h1>
              <p className="text-xs text-gray-300 mt-1">{subtitulo}</p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => router.push(LISTA)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:bg-white/10 hover:text-white transition-colors text-2xl cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="overflow-y-auto flex-1">
          {errorCarga ? (
            <div className="p-8 flex flex-col items-start gap-4">
              <p role="alert" className="text-sm text-red-400">
                {errorCarga}
              </p>
              <Link
                href={LISTA}
                className="text-sm text-gray-300 hover:text-[#D9A441] transition-colors"
              >
                &larr; Volver a Productos
              </Link>
            </div>
          ) : !form ? (
            <p className="p-8 text-sm text-gray-400">Cargando producto...</p>
          ) : (
            <form onSubmit={guardar} className="p-8 space-y-7">
              {/* INFORMACIÓN GENERAL */}
              <section>
                <h2 className={estiloSeccion}>Información general</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label htmlFor="name" className={estiloLabel}>
                      Nombre <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="name"
                      type="text"
                      required
                      maxLength={100}
                      value={form.name}
                      onChange={(e) => cambiar("name", e.target.value)}
                      placeholder="Ingresa el nombre del producto"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="brand_id" className={estiloLabel}>
                      Marca <span className="text-[#D9A441]">*</span>
                    </label>
                    <select
                      id="brand_id"
                      required
                      value={form.brand_id}
                      onChange={(e) => cambiar("brand_id", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      <option value="" disabled className="bg-[#29312D] text-white">
                        Seleccionar
                      </option>
                      {opciones(marcas, form.brand_id)}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="category_id" className={estiloLabel}>
                      Categoría <span className="text-[#D9A441]">*</span>
                    </label>
                    <select
                      id="category_id"
                      required
                      value={form.category_id}
                      onChange={(e) => cambiar("category_id", e.target.value)}
                      className={`${estiloInput} cursor-pointer`}
                    >
                      <option value="" disabled className="bg-[#29312D] text-white">
                        Seleccionar
                      </option>
                      {opciones(categorias, form.category_id)}
                    </select>
                  </div>
                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* PRESENTACIÓN Y PRECIO */}
              <section>
                <h2 className={estiloSeccion}>
                  {editando ? "Presentación, precio y estado" : "Presentación y precio"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="presentation" className={estiloLabel}>
                      Presentación <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="presentation"
                      type="text"
                      required
                      maxLength={30}
                      list="presentaciones"
                      value={form.presentation}
                      onChange={(e) => cambiar("presentation", e.target.value)}
                      placeholder="Ej. Bottle, Can, Keg"
                      className={estiloInput}
                    />
                    <datalist id="presentaciones">
                      {PRESENTACIONES.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label htmlFor="content_ml" className={estiloLabel}>
                      Contenido (ml) <span className="text-[#D9A441]">*</span>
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
                      placeholder="Ingresa el contenido en ml"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="alcohol_content" className={estiloLabel}>
                      Alcohol (%) <span className="text-[#D9A441]">*</span>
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
                      placeholder="Ingresa el porcentaje"
                      className={estiloInput}
                    />
                  </div>

                  <div>
                    <label htmlFor="sale_price" className={estiloLabel}>
                      Precio de venta ($) <span className="text-[#D9A441]">*</span>
                    </label>
                    <input
                      id="sale_price"
                      type="number"
                      required
                      min={0}
                      step={0.01}
                      value={form.sale_price}
                      onChange={(e) => cambiar("sale_price", e.target.value)}
                      placeholder="Ingresa el precio"
                      className={estiloInput}
                    />
                  </div>

                  {editando && (
                    <div>
                      <label htmlFor="status" className={estiloLabel}>
                        Estado <span className="text-[#D9A441]">*</span>
                      </label>
                      <select
                        id="status"
                        value={form.status}
                        onChange={(e) => cambiar("status", e.target.value)}
                        className={`${estiloInput} cursor-pointer`}
                      >
                        {ESTADOS.map((s) => (
                          <option
                            key={s.valor}
                            value={s.valor}
                            className="bg-[#29312D] text-white"
                          >
                            {s.etiqueta}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </section>

              <div className="border-t border-white/10" />

              {/* IMAGEN (URL EXTERNA) */}
              <section>
                <h2 className={estiloSeccion}>Imagen</h2>

                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  <div className="flex-1 w-full">
                    <label htmlFor="image_url" className={estiloLabel}>
                      Enlace de la imagen
                    </label>
                    <input
                      id="image_url"
                      type="url"
                      maxLength={500}
                      value={form.image_url}
                      onChange={(e) => cambiar("image_url", e.target.value)}
                      placeholder="https://ejemplo.com/imagen.png"
                      className={estiloInput}
                    />
                    <p className="text-xs text-gray-400 mt-2">
                      Opcional. Pega el enlace directo a una imagen (termina en .png,
                      .jpg o .webp). Déjalo vacío para quitarla.
                    </p>
                  </div>

                  {/* Vista previa */}
                  <div className="w-28 h-28 shrink-0 rounded-xl bg-[#414944] border border-white/10 flex items-center justify-center overflow-hidden">
                    {!form.image_url.trim() ? (
                      <span className="text-xs text-gray-400 text-center px-2">Sin imagen</span>
                    ) : imagenRota === form.image_url.trim() ? (
                      <span className="text-xs text-red-300 text-center px-2">
                        No se pudo cargar
                      </span>
                    ) : (
                      // Imagen de cualquier dominio: <img> en vez de next/image
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={form.image_url.trim()}
                        alt="Vista previa del producto"
                        className="w-full h-full object-contain"
                        onError={() => setImagenRota(form.image_url.trim())}
                      />
                    )}
                  </div>
                </div>
              </section>

              {/* MENSAJE DE ERROR */}
              {error && (
                <p
                  role="alert"
                  className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl p-3"
                >
                  {error}
                </p>
              )}

              {/* BOTONES */}
              <div className="flex flex-col-reverse sm:flex-row justify-end items-center gap-3 pt-5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => router.push(LISTA)}
                  className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={enviando}
                  className="w-full sm:w-auto px-7 py-3 text-sm font-semibold text-[#171A18] bg-[#D9A441] hover:bg-[#E3B14F] disabled:opacity-60 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  {enviando
                    ? "Guardando..."
                    : editando
                      ? "Guardar cambios"
                      : "+ Agregar Producto"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
