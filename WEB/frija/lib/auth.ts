// Sesión del navegador: el token que entrega la API PHP en POST /auth/login.
// Solo se usa en componentes de cliente ("use client"), porque sessionStorage
// no existe en el servidor de Next.js.

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

const TOKEN_KEY = "token";
const EXPIRES_KEY = "token_expires_at";

// Las claves deben coincidir con el enum `role` de la tabla users
// (ADMIN, MANAGER, SALES, INVENTORY, CUSTOMER): es el rol que viaja en el token.
// Rutas de acceso para los cinco roles del sistema.
const RUTAS_POR_ROL: Record<string, string> = {
  ADMIN: "/MainAdmin",
  MANAGER: "/MainManager",
  INVENTORY: "/MainInventory",
  SALES: "/MainSeller",
  CUSTOMER: "/MainClient",
};

/** Ruta del panel que le corresponde a un rol, o null si no es válido. */
export function rutaPorRol(rol?: string | null): string | null {
  return rol ? RUTAS_POR_ROL[rol.trim().toUpperCase()] ?? null : null;
}

/** Rol del usuario según el token actual, o null si no hay sesión. */
export function getRole(): string | null {
  const token = getToken();
  return token ? decodeToken(token)?.role?.toUpperCase() ?? null : null;
}

export interface TokenPayload {
  sub: number;
  role: string;
  exp?: number;
}

export function saveSession(token: string, expiresAt: string | null) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(EXPIRES_KEY, expiresAt ?? "");
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(EXPIRES_KEY);
  // Restos del antiguo modo demostración.
  sessionStorage.removeItem("demo_mode");
}

/** Devuelve el token si existe y no ha caducado; si caducó, lo borra. */
export function getToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  const payload = decodeToken(token);
  if (!payload || (payload.exp !== undefined && payload.exp * 1000 <= Date.now())) {
    clearSession();
    return null;
  }

  return token;
}

/**
 * Lee los datos del token (id de usuario, rol y caducidad) sin verificar la
 * firma: la API es quien la verifica en cada petición.
 */
export function decodeToken(token: string): TokenPayload | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;

    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));

    if (typeof payload.sub !== "number" || typeof payload.role !== "string") {
      return null;
    }

    return payload as TokenPayload;
  } catch {
    return null;
  }
}

/** Cabeceras para llamar a rutas protegidas de la API. */
export function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}
