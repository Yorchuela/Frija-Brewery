
"use client";

import Link from "next/link";

const contactos = [
  {
    cargo: "Administrador",
    telefono: "+52 55 0000 0001",
    correo: "admin@frija.example.com",
  },
  {
    cargo: "Gerente",
    telefono: "+52 55 0000 0002",
    correo: "gerente@frija.example.com",
  },
];

export default function RecuperarPassword() {
  return (
    <div className="relative isolate -mt-24 flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-8 pt-24">

      {/* FONDO */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[url('/Images/bg_login.jpg')] bg-cover bg-center"
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-black/40"
      />

      {/* ANIMACIÓN */}
      <style>{`
        @keyframes login-card-in {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .login-card-in {
          animation: login-card-in 0.5s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .login-card-in {
            animation: none;
          }
        }
      `}</style>

      {/* TARJETA */}
      <div className="login-card-in w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.07] px-8 py-10 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:px-10">

        <div className="flex flex-col items-center">

          {/* LOGO */}
          <div className="mb-8 flex flex-col items-center">
            <img
              src="/Images/login_logo.png"
              alt="Logo FRIJA"
              className="h-auto w-56 max-w-full"
            />
          </div>

          {/* TÍTULO */}
          <div className="mb-6 text-center">
            <h1 className="text-lg font-semibold text-white">
              Recuperar contraseña
            </h1>

            <p className="mt-2 text-xs leading-relaxed text-gray-300">
              Para recuperar el acceso a tu cuenta, es necesario que
              te comuniques con el administrador de tu sistema.
            </p>
          </div>

          {/* AVISO */}
          <div className="mb-6 flex w-full flex-col items-center rounded-xl border border-[#d9a441]/30 bg-[#d9a441]/10 px-5 py-4 text-center">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="mb-3 h-9 w-9 text-[#e8bd68]"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5" />
              <path d="M12 8h.01" />
            </svg>

            <p className="text-sm font-semibold text-white">
              ¿Olvidaste tu contraseña?
            </p>

            <p className="mt-2 text-xs leading-relaxed text-gray-300">
              Debes acudir con tu administrador o gerente para
              solicitar el restablecimiento de tu contraseña.
            </p>
          </div>

          {/* CONTACTOS */}
          <div className="w-full">
            <h2 className="mb-4 text-center text-sm font-semibold text-white">
              Contactos de soporte
            </h2>

            <div className="flex flex-col gap-3">
              {contactos.map((contacto) => (
                <div
                  key={contacto.cargo}
                  className="rounded-xl border border-white/10 bg-black/20 p-4"
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#e8bd68]">
                    {contacto.cargo}
                  </p>

                  {/* TELÉFONO */}
                  <a
                    href={`tel:${contacto.telefono.replace(/\s/g, "")}`}
                    className="mb-2 flex items-center gap-3 text-xs text-gray-200 transition-colors hover:text-[#e8bd68]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 11.2 18.8a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.08 3.18 2 2 0 0 1 4.07 1h3a2 2 0 0 1 2 1.72c.12.96.35 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.05 8.95a16 16 0 0 0 6 6l1.33-1.27a2 2 0 0 1 2.1-.45c.9.35 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z" />
                    </svg>

                    {contacto.telefono}
                  </a>

                  {/* CORREO */}
                  <a
                    href={`mailto:${contacto.correo}`}
                    className="flex items-center gap-3 text-xs text-gray-200 transition-colors hover:text-[#e8bd68]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    >
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-10 6L2 7" />
                    </svg>

                    {contacto.correo}
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* VOLVER */}
          <div className="mt-8">
            <Link
              href="/"
              className="text-xs text-gray-400 transition-colors hover:text-white"
            >
              ← Volver a iniciar sesión
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
