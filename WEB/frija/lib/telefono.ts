export const DIGITOS_TELEFONO = 10;

export const MENSAJE_TELEFONO = "El teléfono debe tener exactamente 10 dígitos.";

export function soloDigitos(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, DIGITOS_TELEFONO);
}

export function telefonoValido(valor: string): boolean {
  const limpio = valor.trim();
  return limpio === "" || /^\d{10}$/.test(limpio);
}
