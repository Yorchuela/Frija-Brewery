"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/auth";

type Paso = "correo" | "codigo" | "nueva" | "listo";

interface ApiResponse {
  status?: string;
  data?: { reset_token?: string };
  error?: string;
}

function mensajeDeError(status: number, error?: string): string {
  if (status === 400) return error || "Datos inválidos.";
  if (status === 401) return error || "El código es incorrecto o ya expiró.";
  if (status === 429) return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  if (status === 503) return "El servicio no está disponible por el momento.";
  if (status >= 500) return "Error interno de la API. Revisa la consola del servidor.";
  return error || "Ocurrió un error. Inténtalo de nuevo.";
}

// Llamada genérica a la API: devuelve el JSON o lanza un Error con mensaje para el usuario.
async function llamarApi(ruta: string, body: object): Promise<ApiResponse> {
  if (!API_URL) {
    throw new Error("No está configurada NEXT_PUBLIC_API_URL en .env.local.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${ruta}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      `No se pudo conectar con la API en ${API_URL}. Revisa que el servidor esté corriendo.`
    );
  }

  const result: ApiResponse = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(mensajeDeError(response.status, result.error));
  }

  return result;
}

const inputClass =
  "bg-[#fcfbf9] text-gray-800 text-sm rounded-full px-4 py-3 outline-none focus:ring-2 focus:ring-[#d9a441]";

const buttonClass =
  "mt-3 border border-white/15 bg-black text-white enabled:hover:border-[#d9a441] enabled:hover:bg-[#d9a441] enabled:hover:text-neutral-900 disabled:opacity-50 font-medium py-3 rounded-full transition-all shadow-md text-sm cursor-pointer disabled:cursor-not-allowed";

export default function RecuperarPassword() {
  const router = useRouter();

  const [paso, setPaso] = useState<Paso>("correo");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [message, setMessage] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  // Ejecuta una acción mostrando el estado de carga y los errores en el formulario.
  const ejecutar = async (accion: () => Promise<void>) => {
    setMessage("");
    setInfo("");
    setLoading(true);
    try {
      await accion();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Ocurrió un error. Inténtalo de nuevo."
      );
    } finally {
      setLoading(false);
    }
  };

  // Paso 1: pedir el código al correo.
  const enviarCodigo = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    ejecutar(async () => {
      await llamarApi("/auth/forgot-password", { Email: email.trim() });
      setCodigo("");
      setPaso("codigo");
    });
  };

  // Reenviar el código desde el paso 2.
  const reenviarCodigo = () => {
    ejecutar(async () => {
      await llamarApi("/auth/forgot-password", { Email: email.trim() });
      setInfo("Te enviamos un nuevo código.");
    });
  };

  // Paso 2: el servidor compara el código y devuelve un token temporal de restablecimiento.
  const verificarCodigo = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    ejecutar(async () => {
      const result = await llamarApi("/auth/verify-code", {
        Email: email.trim(),
        Code: codigo.trim(),
      });
      if (!result.data?.reset_token) {
        throw new Error("No fue posible verificar el código.");
      }
      setResetToken(result.data.reset_token);
      setPaso("nueva");
    });
  };

  // Paso 3: guardar la nueva contraseña.
  const guardarPassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password.length < 8) {
      setMessage("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmar) {
      setMessage("Las contraseñas no coinciden.");
      return;
    }

    ejecutar(async () => {
      await llamarApi("/auth/reset-password", {
        Email: email.trim(),
        ResetToken: resetToken,
        NewPassword: password,
      });
      setPaso("listo");
    });
  };

  const titulos: Record<Paso, { titulo: string; texto: string }> = {
    correo: {
      titulo: "Recuperar contraseña",
      texto: "Escribe tu correo y te enviaremos un código de verificación.",
    },
    codigo: {
      titulo: "Revisa tu correo",
      texto: `Enviamos un código a ${email.trim()}. Escríbelo para continuar.`,
    },
    nueva: {
      titulo: "Nueva contraseña",
      texto: "Elige una contraseña nueva para tu cuenta.",
    },
    listo: {
      titulo: "¡Listo!",
      texto: "Tu contraseña se actualizó correctamente.",
    },
  };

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

          <div className="mb-8 flex flex-col items-center">
            <img
              src="/Images/login_logo.png"
              alt="Logo FRIJA"
              className="h-auto w-56 max-w-full"
            />
          </div>

          <div className="mb-6 text-center">
            <h1 className="text-lg font-semibold text-white">
              {titulos[paso].titulo}
            </h1>
            <p className="mt-1.5 text-xs text-gray-300">
              {titulos[paso].texto}
            </p>
          </div>

          {/* PASO 1: correo */}
          {paso === "correo" && (
            <form className="w-full flex flex-col gap-5" onSubmit={enviarCodigo}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-xs text-gray-300 font-medium">
                  Correo electrónico
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@frija.com"
                  required
                  className={inputClass}
                />
              </div>

              {message && (
                <p className="text-sm text-red-400 text-center">{message}</p>
              )}

              <button type="submit" disabled={loading} className={buttonClass}>
                {loading ? "Enviando..." : "Enviar código"}
              </button>
            </form>
          )}

          {/* PASO 2: código */}
          {paso === "codigo" && (
            <form className="w-full flex flex-col gap-5" onSubmit={verificarCodigo}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="codigo" className="text-xs text-gray-300 font-medium">
                  Código de verificación
                </label>
                <input
                  id="codigo"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  required
                  className={`${inputClass} text-center tracking-[0.5em]`}
                />
              </div>

              {message && (
                <p className="text-sm text-red-400 text-center">{message}</p>
              )}
              {info && (
                <p className="text-sm text-emerald-400 text-center">{info}</p>
              )}

              <button
                type="submit"
                disabled={loading || codigo.length < 6}
                className={buttonClass}
              >
                {loading ? "Verificando..." : "Verificar código"}
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMessage("");
                    setInfo("");
                    setPaso("correo");
                  }}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cambiar correo
                </button>
                <button
                  type="button"
                  onClick={reenviarCodigo}
                  disabled={loading}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  Reenviar código
                </button>
              </div>
            </form>
          )}

          {/* PASO 3: nueva contraseña */}
          {paso === "nueva" && (
            <form className="w-full flex flex-col gap-5" onSubmit={guardarPassword}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-xs text-gray-300 font-medium">
                  Nueva contraseña
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                  required
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="confirmar" className="text-xs text-gray-300 font-medium">
                  Confirmar contraseña
                </label>
                <input
                  id="confirmar"
                  type="password"
                  value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)}
                  placeholder="Repite tu contraseña"
                  autoComplete="new-password"
                  required
                  className={inputClass}
                />
              </div>

              {message && (
                <p className="text-sm text-red-400 text-center">{message}</p>
              )}

              <button type="submit" disabled={loading} className={buttonClass}>
                {loading ? "Guardando..." : "Guardar contraseña"}
              </button>
            </form>
          )}

          {/* PASO 4: éxito */}
          {paso === "listo" && (
            <button
              type="button"
              onClick={() => router.push("/")}
              className={`${buttonClass} w-full`}
            >
              Ir a iniciar sesión
            </button>
          )}

          {paso !== "listo" && (
            <div className="mt-10">
              <Link
                href="/"
                className="text-xs text-gray-400 hover:text-white transition-colors"
              >
                ← Volver a iniciar sesión
              </Link>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
