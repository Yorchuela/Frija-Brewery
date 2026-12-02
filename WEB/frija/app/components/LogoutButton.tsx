"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { API_URL, authHeaders, clearSession, getToken } from "@/lib/auth";

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    const token = getToken();

    try {
      if (token) {
        await fetch(`${API_URL}/auth/logout`, {
          method: "POST",
          headers: authHeaders(token),
        });
      }
    } catch (error) {
      console.error("No se pudo revocar el token en la API:", error);
    } finally {
      clearSession();
      router.replace("/");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="font-medium text-red-700 transition-colors hover:text-red-500 hover:underline disabled:opacity-50 cursor-pointer"
    >
      {loading ? "Cerrando..." : "Cerrar sesión"}
    </button>
  );
}
