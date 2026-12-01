import FormularioCliente from "../customer_form";

<<<<<<< HEAD
export default function AgregarClientePage() {
  return <FormularioCliente />;
=======
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { crearUsuarioEnBD, NuevoUsuarioPayload } from "./actions";

const ROLES_DISPONIBLES = [
  "Administrador",
  "Gerente",
  "Vendedor",
  "Inventario",
  "Clientes",
];

const estiloInput =
  "w-full bg-[#414944] text-white text-sm px-4 py-3 rounded-xl border border-white/10 placeholder:text-gray-400 outline-none focus:border-[#D9A441] focus:ring-1 focus:ring-[#D9A441]/30 transition-all";

const estiloLabel = "block text-sm font-medium text-gray-200 mb-2";

const estiloSeccion =
  "text-xs font-semibold text-[#D9A441] mb-5 uppercase tracking-widest";

export default function AgregarUsuarioPage() {
  const router = useRouter();

  const [form, setForm] = useState<NuevoUsuarioPayload>({
    nombre: "",
    apellidoPaterno: "",
    apellidoMaterno: "",
    correo: "",
    telefono: "",
    contrasena: "",
    rol: "",
  });

  const [rolAbierto, setRolAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: "error" | "exito";
    texto: string;
  } | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Cierra el menú desplegable de Rol si se hace clic fuera
  useEffect(() => {
    function manejarClicFuera(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setRolAbierto(false);
      }
    }
    document.addEventListener("mousedown", manejarClicFuera);
    return () => document.removeEventListener("mousedown", manejarClicFuera);
  }, []);

  const handleChange = (campo: keyof NuevoUsuarioPayload, valor: string) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
    if (feedback) setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setFeedback(null);

    const respuesta = await crearUsuarioEnBD(form);

    setEnviando(false);

    if (!respuesta.ok) {
      setFeedback({ tipo: "error", texto: respuesta.mensaje });
      return;
    }

    setFeedback({ tipo: "exito", texto: respuesta.mensaje });
    // Cuando ya tengas BD real, puedes redirigir de vuelta a la lista:
    // router.push("/MainAdmin/Admin_resources/users");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      {/* Ventana flotante */}
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-[#29312D] text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        {/* Encabezado */}
        <div className="shrink-0 flex items-center justify-between px-8 py-5 bg-[#3B443F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441] flex items-center justify-center text-[#171A18] text-2xl">
              +
            </div>

            <div>
              <h1 className="text-xl font-semibold">Agregar Usuario</h1>
              <p className="text-xs text-gray-300 mt-1">
                Registra un nuevo usuario en el sistema
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => router.back()}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:bg-white/10 hover:text-white transition-colors text-2xl cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="overflow-y-auto flex-1">
          <form onSubmit={handleSubmit} className="p-8 space-y-7">
            {/* INFORMACIÓN PERSONAL */}
            <section>
              <h2 className={estiloSeccion}>Información personal</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label htmlFor="nombre" className={estiloLabel}>
                    Nombre <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="nombre"
                    type="text"
                    required
                    value={form.nombre}
                    onChange={(e) => handleChange("nombre", e.target.value)}
                    placeholder="Ingresa el nombre"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="apellidoPaterno" className={estiloLabel}>
                    Apellido Paterno <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="apellidoPaterno"
                    type="text"
                    required
                    value={form.apellidoPaterno}
                    onChange={(e) =>
                      handleChange("apellidoPaterno", e.target.value)
                    }
                    placeholder="Ingresa el apellido paterno"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="apellidoMaterno" className={estiloLabel}>
                    Apellido Materno
                  </label>
                  <input
                    id="apellidoMaterno"
                    type="text"
                    value={form.apellidoMaterno}
                    onChange={(e) =>
                      handleChange("apellidoMaterno", e.target.value)
                    }
                    placeholder="Ingresa el apellido materno"
                    className={estiloInput}
                  />
                </div>
              </div>
            </section>

            <div className="border-t border-white/10" />

            {/* CUENTA Y ACCESO */}
            <section>
              <h2 className={estiloSeccion}>Cuenta y acceso</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="correo" className={estiloLabel}>
                    Correo <span className="text-[#D9A441]">*</span>
                  </label>
                  <input
                    id="correo"
                    type="email"
                    required
                    value={form.correo}
                    onChange={(e) => handleChange("correo", e.target.value)}
                    placeholder="Ingresa el correo electrónico"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="telefono" className={estiloLabel}>
                    Teléfono
                  </label>
                  <input
                    id="telefono"
                    type="tel"
                    value={form.telefono}
                    onChange={(e) => handleChange("telefono", e.target.value)}
                    placeholder="Ingresa el teléfono"
                    className={estiloInput}
                  />
                </div>

                <div>
                  <label htmlFor="contrasena" className={estiloLabel}>
                    Contraseña
                  </label>
                  <input
                    id="contrasena"
                    type="password"
                    value={form.contrasena}
                    onChange={(e) => handleChange("contrasena", e.target.value)}
                    placeholder="Ingresa la contraseña"
                    className={estiloInput}
                  />
                </div>

                {/* Rol (dropdown personalizado) */}
                <div ref={dropdownRef}>
                  <label className={estiloLabel}>
                    Rol <span className="text-[#D9A441]">*</span>
                  </label>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setRolAbierto((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={rolAbierto}
                      className={`${estiloInput} flex items-center justify-between text-left cursor-pointer ${
                        rolAbierto ? "border-[#D9A441] ring-1 ring-[#D9A441]/30" : ""
                      }`}
                    >
                      <span className={form.rol ? "text-white" : "text-gray-400"}>
                        {form.rol || "Seleccionar rol"}
                      </span>
                      <span
                        className={`text-gray-300 text-xs transition-transform ${
                          rolAbierto ? "rotate-180" : ""
                        }`}
                      >
                        ▼
                      </span>
                    </button>

                    {rolAbierto && (
                      <div
                        role="listbox"
                        className="absolute left-0 right-0 top-full mt-1.5 bg-[#3B443F] text-white rounded-xl shadow-2xl overflow-hidden z-20 border border-white/10"
                      >
                        {ROLES_DISPONIBLES.map((rolItem) => (
                          <button
                            key={rolItem}
                            type="button"
                            role="option"
                            aria-selected={form.rol === rolItem}
                            onClick={() => {
                              handleChange("rol", rolItem);
                              setRolAbierto(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                              form.rol === rolItem
                                ? "bg-[#D9A441] text-[#171A18] font-semibold"
                                : "hover:bg-white/10"
                            }`}
                          >
                            {rolItem}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* MENSAJE DE ESTADO */}
            {feedback && (
              <p
                role="alert"
                className={`text-sm rounded-xl p-3 border ${
                  feedback.tipo === "error"
                    ? "text-red-300 bg-red-500/10 border-red-500/20"
                    : "text-[#D9A441] bg-[#D9A441]/10 border-[#D9A441]/20"
                }`}
              >
                {feedback.texto}
              </p>
            )}

            {/* BOTONES */}
            <div className="flex flex-col-reverse sm:flex-row justify-end items-center gap-3 pt-5 border-t border-white/10">
              <button
                type="button"
                onClick={() => router.back()}
                className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={enviando}
                className="w-full sm:w-auto px-7 py-3 text-sm font-semibold text-[#171A18] bg-[#D9A441] hover:bg-[#E3B14F] disabled:opacity-60 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                {enviando ? "Guardando..." : "+ Agregar Usuario"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
>>>>>>> 60894ff1cc32375acc51819fb7f0d6b3c61f9155
}
