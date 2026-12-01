// Un bloque de "Actividad Reciente".
// Recibe los datos de una sola actividad y dibuja el mismo diseño que tenías.

export type Actividad = {
  id: number | string;
  nombre: string; // Ej. "Venta #5 registrada"
  etiquetaPersona?: string; // "Cliente" (por defecto) o "Proveedor"
  persona: string; // Ej. "Jorge Sanchez Diaz"
  sucursal?: string | null; // Las importaciones no tienen sucursal
  hora: string; // Ej. "hace 25 minutos"
};

export default function BloqueActividad({
  id,
  nombre,
  etiquetaPersona = "Cliente",
  persona,
  sucursal,
  hora,
}: Actividad) {
  return (
    <div
      data-actividad-id={id}
      className="bg-[#323933] p-4 rounded-lg flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-6 h-6 bg-white rounded-sm shrink-0"></div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{nombre}</p>
          <p className="text-xs text-gray-400">
            {etiquetaPersona}: {persona}
            {sucursal && <>&nbsp;&nbsp;&nbsp; Sucursal: {sucursal}</>}
          </p>
        </div>
      </div>
      <span className="text-xs text-gray-400 shrink-0">{hora}</span>
    </div>
  );
}
