interface FrijaSkeletonProps {
  tipo: "indicadores" | "tabla" | "formulario";
  mensaje?: string;
}

export default function FrijaSkeleton({
  tipo,
  mensaje = "Consultando información del servidor...",
}: FrijaSkeletonProps) {
  const bloque = "rounded-md bg-[#48534b] motion-safe:animate-pulse";

  const colores = [
    "#d9a441",
    "#93c5fd",
    "#eab308",
    "#f87171",
    "#86c9a1",
    "#9ca3af",
  ];

  return (
    <div role="status" aria-live="polite" aria-busy="true"
      className="w-full space-y-5">

      <div aria-hidden="true">
        {tipo === "indicadores" && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {colores.map((color, i) => (
              <div
                key={i}
                style={{ borderLeftColor: color }}
                className="relative min-h-32 space-y-4 rounded-xl border border-gray-800 border-l-4 bg-[#29312d] p-5"
              >
                <div className={`${bloque} h-3 w-3/5`} />
                <div className={`${bloque} h-8 w-2/5`} />
                <div className={`${bloque} h-2 w-4/5`} />
                <div className={`${bloque} absolute right-4 top-1 h-8 w-8`} />
              </div>
            ))}
          </div>
        )}

        {tipo === "tabla" && (
          <div className="overflow-hidden rounded-xl border border-gray-800 bg-[#29312d]">
            <div className="grid grid-cols-4 gap-4 bg-[#39423b] p-5">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={`${bloque} h-3 w-4/5`} />
              ))}
            </div>

            {Array.from({ length: 6 }, (_, fila) => (
              <div
                key={fila}
                className="grid grid-cols-4 gap-4 border-t border-gray-800 p-5"
              >
                {Array.from({ length: 4 }, (_, columna) => (
                  <div
                    key={columna}
                    style={{ animationDelay: `${fila * 90}ms` }}
                    className={`${bloque} h-3 ${columna === 0 ? "w-full" : "w-3/4"}`}
                  />
                ))}
              </div>
            ))}
          </div>
        )}

        {tipo === "formulario" && (
          <div className="max-w-3xl space-y-6 rounded-xl border border-gray-800 bg-[#29312d] p-6">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="space-y-3">
                <div className={`${bloque} h-3 w-28`} />
                <div className={`${bloque} h-11 w-full`} />
              </div>
            ))}

            <div className="flex gap-3">
              <div className="h-11 w-40 rounded-lg bg-[#8c733d] motion-safe:animate-pulse" />
              <div className={`${bloque} h-11 w-24`} />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-3 py-3">
        <span
          aria-hidden="true"
          className="h-5 w-5 rounded-full border-2 border-[#d9a441]/20 border-t-[#d9a441] motion-safe:animate-spin"
        />
        <p className="text-sm text-gray-400">
          {mensaje}
        </p>
      </div>
    </div>
  );
}