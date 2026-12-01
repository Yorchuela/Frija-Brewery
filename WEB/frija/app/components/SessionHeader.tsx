"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  API_URL,
  authHeaders,
  clearSession,
  decodeToken,
  getToken,
} from "@/lib/auth";

interface SessionUser {
  first_name: string;
  paternal_last_name: string;
  role: string;
}

// Muestra quién inició sesión y protege las páginas de /MainAdmin:
// sin token válido, regresa al login.
export default function SessionHeader() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const token = getToken();
    const payload = token ? decodeToken(token) : null;

    if (!token || !payload) {
      router.replace("/");
      return;
    }

    const controller = new AbortController();

    fetch(`${API_URL}/users/${payload.sub}`, {
      headers: authHeaders(token),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          // Token revocado o usuario desactivado.
          clearSession();
          router.replace("/");
          return;
        }

        const result = await response.json();
        if (response.ok && result.data) {
          setUser(result.data as SessionUser);
        }
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("No se pudo cargar el usuario de la sesión:", error);
      });

    return () => controller.abort();
  }, [router]);

  if (!user) {
    return (
      <span className="text-xs text-gray-500 font-medium">
        Cargando sesión...
      </span>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col items-end leading-tight">
        <span className="text-xs text-gray-700 font-medium">
          {user.first_name} {user.paternal_last_name}
        </span>
        <span className="text-[10px] text-gray-500 uppercase tracking-wide">
          {user.role}
        </span>
      </div>

      <div className="w-8 h-8 bg-[#d9a441] rounded-full flex items-center justify-center text-gray-900 text-xs font-bold">
        {user.first_name.charAt(0).toUpperCase()}
      </div>
    </div>
  );
}
