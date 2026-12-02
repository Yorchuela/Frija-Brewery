
"use client";

import { API_URL, getToken, getRole, authHeaders } from "@/lib/auth";

export interface NuevoUsuarioPayload {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  correo: string;
  telefono: string;
  contrasena: string;
  rol: string;
  // branch_id como texto; "" = sin sucursal
  sucursal: string;
}

// Roles que trabajan en una sucursal: su panel la necesita para mostrar datos.
export const ROLES_CON_SUCURSAL = ["Gerente", "Vendedor", "Inventario"];

const ROLES_API: Record<string, string> = {
  Administrador: "ADMIN",
  Gerente: "MANAGER",
  Vendedor: "SALES",
  Inventario: "INVENTORY",
  Clientes: "CUSTOMER",
  Cliente: "CUSTOMER",
};

export async function crearUsuarioEnBD(
  datos: NuevoUsuarioPayload
): Promise<{ ok: boolean; mensaje: string }> {

  if (
    !datos.nombre.trim() ||
    !datos.apellidoPaterno.trim() ||
    !datos.correo.trim() ||
    !datos.contrasena ||
    !datos.rol.trim()
  ) {
    return {
      ok: false,
      mensaje: "Completa todos los campos obligatorios.",
    };
  }

  if (datos.contrasena.length < 8) {
    return {
      ok: false,
      mensaje: "La contraseña debe tener al menos 8 caracteres.",
    };
  }

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!correoValido.test(datos.correo.trim())) {
    return {
      ok: false,
      mensaje: "Ingresa un correo electrónico válido.",
    };
  }

  const rolAPI = ROLES_API[datos.rol];

  if (!rolAPI) {
    return {
      ok: false,
      mensaje: "Selecciona un rol válido.",
    };
  }

  try {
    const token = getToken();

    if (!token || getRole() !== "ADMIN") {
      return {
        ok: false,
        mensaje: "Necesitas una sesión de administrador válida.",
      };
    }

    const payload = {
      first_name: datos.nombre.trim(),
      paternal_last_name: datos.apellidoPaterno.trim(),

      ...(datos.apellidoMaterno.trim()
        ? { maternal_last_name: datos.apellidoMaterno.trim() }
        : {}),

      email: datos.correo.trim(),

      ...(datos.telefono.trim()
        ? { phone: datos.telefono.trim() }
        : {}),

      password: datos.contrasena,
      role: rolAPI,

      ...(ROLES_CON_SUCURSAL.includes(datos.rol) && datos.sucursal
        ? { branch_id: Number(datos.sucursal) }
        : {}),
      status: "ACTIVE",
    };

    const respuesta = await fetch(
      `${API_URL.replace(/\/+$/, "")}/users`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    const resultado = await respuesta.json().catch(() => null);

    if (respuesta.status === 401) {
      return {
        ok: false,
        mensaje: "Tu sesión ha expirado. Inicia sesión nuevamente.",
      };
    }

    if (respuesta.status === 403) {
      return {
        ok: false,
        mensaje: "No tienes permisos para registrar este usuario.",
      };
    }

    if (!respuesta.ok) {
      const error = resultado?.error ?? resultado?.message;

      return {
        ok: false,
        mensaje:
          typeof error === "string"
            ? error
            : `No se pudo registrar el usuario. HTTP ${respuesta.status}`,
      };
    }

    if (!resultado) {
      return {
        ok: false,
        mensaje: "No se pudo confirmar el registro. Consulta la lista antes de reintentar.",
      };
    }

    return {
      ok: true,
      mensaje: "Registro aceptado por el servidor. Verifica el usuario y su rol en la lista.",
    };

  } catch {
    return {
      ok: false,
      mensaje: "No se pudo completar la comunicación con el servidor. Verifica la lista antes de reintentar.",
    };
  }
}
