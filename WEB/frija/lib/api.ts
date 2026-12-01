// Lectura de la API PHP desde componentes de cliente.
import { API_URL, authHeaders } from "@/lib/auth";

/** La API respondió 401: el token caducó o fue revocado. */
export class SesionExpirada extends Error {}

/**
 * GET a una ruta protegida; devuelve `data` de la respuesta.
 * Lanza SesionExpirada con 401 y Error con el mensaje de la API en otros fallos.
 */
export async function apiGet<T>(
  ruta: string,
  token: string,
  signal?: AbortSignal
): Promise<T> {
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    headers: authHeaders(token),
    cache: "no-store",
    signal,
  });

  if (respuesta.status === 401) throw new SesionExpirada();

  const resultado = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || resultado.data === undefined) {
    throw new Error(resultado.error || `No se pudo consultar ${ruta}.`);
  }

  return resultado.data as T;
}

/** Una petición cancelada al salir de la página: no es un error que mostrar. */
export function esCancelacion(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

// Marcas y categorías: catálogos que usan productos.
export interface MarcaAPI {
  brand_id: number;
  name: string;
  country_of_origin: string;
  status: string;
}

export interface CategoriaAPI {
  category_id: number;
  name: string;
  description: string | null;
  status: string;
}

export interface ProductoAPI {
  product_id: number;
  name: string;
  brand_id: number;
  category_id: number;
  presentation: string;
  content_ml: number;
  alcohol_content: string;
  sale_price: string;
  // URL externa de la imagen; null (o ausente si la columna aún no existe) = sin imagen
  image_url?: string | null;
  status: string;
}

// Cliente visto desde el punto de venta (GET /customers): solo datos de contacto.
export interface ClienteAPI {
  user_id: number;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string | null;
  email: string;
  phone: string | null;
  status: string;
}

// Sucursal (GET /branches y /branches/{id}).
export interface SucursalAPI {
  branch_id: number;
  name: string;
  city: string;
  status: string;
}

// Reportes del administrador (montos sin IVA, como string con 2 decimales).
export interface VentaDiaAPI {
  date: string; // "YYYY-MM-DD", día en hora de Tijuana
  total: string;
  sales: number;
}

export interface VentaProductoAPI {
  product_id: number;
  product_name: string;
  units_sold: number;
  revenue: string;
}

// Inventario por sucursal (GET /inventory): una fila por producto en cada sucursal.
export interface InventarioAPI {
  inventory_id: number;
  branch_id: number;
  product_id: number;
  stock: number;
  minimum_stock: number;
  last_update: string;
}

/** Un producto en una sucursal tiene stock bajo con menos de estas unidades. */
export const UMBRAL_STOCK_BAJO = 100;
