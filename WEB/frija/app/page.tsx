"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FrijaLoader from "./components/FrijaLoader";
import {
  API_URL,
  decodeToken,
  getRole,
  rutaPorRol,
  saveSession,
} from "@/lib/auth";

interface LoginResponse {
  status?: string;
  data?: {
    token: string;
    token_type: string;
    expires_at: string | null;
    persistent: boolean;
    min_remaining_minutes: number;
  };
  error?: string;
}

// Traduce los errores de la API a mensajes para el usuario.
function mensajeDeError(status: number, error?: string): string {
  if (status === 401) return "Correo o contraseña incorrectos.";
  if (status === 429) return "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.";
  if (status === 503) return "La base de datos no está disponible. Revisa que la máquina virtual del servidor esté encendida.";
  if (status >= 500) return "Error interno de la API. Revisa la consola donde corre el servidor PHP.";
  return error || "No fue posible iniciar sesión.";
}

export default function Home() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Si ya hay una sesión válida, ir directo al panel que le corresponde.
  useEffect(() => {
    const destino = rutaPorRol(getRole());
    if (destino) {
      router.replace(destino);
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setMessage("");
    setLoading(true);

    try {
      if (!API_URL) {
        throw new Error(
          "No está configurada NEXT_PUBLIC_API_URL en .env.local."
        );
      }

      let response: Response;
      try {
        response = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            Username: email.trim(),
            Password: password,
            Persistent: false,
          }),
        });
      } catch {
        throw new Error(
          `No se pudo conectar con la API en ${API_URL}. Revisa que el servidor PHP esté corriendo.`
        );
      }

      const result: LoginResponse = await response.json().catch(() => ({}));

      if (!response.ok || !result.data?.token) {
        throw new Error(mensajeDeError(response.status, result.error));
      }

      // El rol viene dentro del token (JWT).
      const destino = rutaPorRol(decodeToken(result.data.token)?.role);

      if (!destino) {
        throw new Error(
          "Tu usuario no tiene un rol válido asignado. Contacta al administrador."
        );
      }

      saveSession(result.data.token, result.data.expires_at);
      router.push(destino);

    } catch (error) {
      // El error se muestra en el formulario; no se registra en consola
      // para que un intento fallido no aparezca como "Issue" en Next.js.
      setMessage(
        error instanceof Error
          ? error.message
          : "No fue posible iniciar sesión."
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <FrijaLoader
        pantallaCompleta
        titulo="Verificando credenciales..."
        mensaje="Estableciendo conexión segura con el sistema"
      />
    );
  }

  return (
    <div className="relative isolate -mt-24 flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-8 pt-24">

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[url('/Images/bg_login.jpg')] bg-cover bg-center"
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-black/40"
      />

      <style>{`
        @keyframes login-card-in {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .login-card-in {
          animation: login-card-in 0.5s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .login-card-in { animation: none; }
        }
      `}</style>

      <div className="login-card-in w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.07] px-8 py-10 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:px-10">

        <div className="flex flex-col items-center">

          <div className="mb-10 flex flex-col items-center">
            <img
              src="/Images/login_logo.png"
              alt="Logo FRIJA"
              className="h-auto w-56 max-w-full"
            />
          </div>

          <form
            className="w-full flex flex-col gap-5"
            onSubmit={handleLogin}
          >

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="email"
                className="text-xs text-gray-300 font-medium"
              >
                Correo electrónico
              </label>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@frija.com"
                required
                className="bg-[#fcfbf9] text-gray-800 text-sm rounded-full px-4 py-3 outline-none focus:ring-2 focus:ring-[#d9a441]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="password"
                className="text-xs text-gray-300 font-medium"
              >
                Contraseña
              </label>

              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña"
                required
                className="bg-[#fcfbf9] text-gray-800 text-sm rounded-full px-4 py-3 outline-none focus:ring-2 focus:ring-[#d9a441]"
              />
            </div>

            {message && (
              <p className="text-sm text-red-400 text-center">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-3 border border-white/15 bg-black text-white enabled:hover:border-[#d9a441] enabled:hover:bg-[#d9a441] enabled:hover:text-neutral-900 disabled:opacity-50 font-medium py-3 rounded-full transition-all shadow-md text-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? "Verificando..." : "Iniciar sesión"}
            </button>

          </form>

          <div className="mt-10">
            <a
              href="/Reset"
              className="text-xs text-gray-400 hover:text-white transition-colors"
            >
              ¿Olvidaste tu contraseña?
            </a>
          </div>

        </div>
      </div>
    </div>
  );
}
