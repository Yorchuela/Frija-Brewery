import { API_URL, authHeaders } from "@/lib/auth";

export class SesionExpirada extends Error {}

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

export function esCancelacion(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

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
  image_url?: string | null;
  status: string;
}

export interface ClienteAPI {
  user_id: number;
  first_name: string;
  paternal_last_name: string;
  maternal_last_name: string | null;
  email: string;
  phone: string | null;
  status: string;
}

export interface SucursalAPI {
  branch_id: number;
  name: string;
  city: string;
  status: string;
}

export interface VentaDiaAPI {
  date: string;
  total: string;
  sales: number;
}

export interface VentaProductoAPI {
  product_id: number;
  product_name: string;
  units_sold: number;
  revenue: string;
}

export interface InventarioAPI {
  inventory_id: number;
  branch_id: number;
  product_id: number;
  stock: number;
  minimum_stock: number;
  last_update: string;
}

export const UMBRAL_STOCK_BAJO = 100;
