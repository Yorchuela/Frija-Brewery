export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

const TOKEN_KEY = "token";
const EXPIRES_KEY = "token_expires_at";

const RUTAS_POR_ROL: Record<string, string> = {
  ADMIN: "/MainAdmin",
  MANAGER: "/MainManager",
  INVENTORY: "/MainInventory",
  SALES: "/MainSeller",
  CUSTOMER: "/MainClient",
};

export function rutaPorRol(rol?: string | null): string | null {
  return rol ? RUTAS_POR_ROL[rol.trim().toUpperCase()] ?? null : null;
}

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
}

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

export function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}
