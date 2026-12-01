# API de clientes — contrato para el frontend

Clientes vistos desde el punto de venta. Son los usuarios con rol `CUSTOMER`; esta API
nunca devuelve contraseñas (ni sus hashes) ni cuentas de otros roles. Requiere `Authorization: Bearer <token>`.

| Método | Ruta | Quién | Qué hace |
| --- | --- | --- | --- |
| `GET` | `/customers` | `SALES`, `ADMIN` | Lista de clientes, ordenada por nombre |
| `GET` | `/customers/{id}` | `SALES`, `ADMIN` | Un cliente (404 si no existe o no es cliente) |
| `POST` | `/customers` | `SALES`, `ADMIN` | Registra un cliente en mostrador |
| `PATCH` | `/customers/{id}` | `SALES`, `ADMIN` | Corrige datos, activa/desactiva y cambia contraseña |

No hay `PUT` ni `DELETE` (405): los clientes tienen ventas y no se borran.

## Reglas

- Se manejan **datos de contacto** (`first_name`, `paternal_last_name`,
  `maternal_last_name`, `email`, `phone`), el **estado** (`status`) y la **contraseña**
  (`password`). Cualquier otro campo (`role`, `branch_id`) se rechaza con 400.
- **Contraseña** (opcional, mínimo 8 caracteres; se guarda solo su hash PBKDF2):
  - En el alta: con contraseña el cliente puede iniciar sesión y entrar a `/MainClient`;
    sin ella queda registrado pero **sin acceso** hasta que se le asigne una.
  - En `PATCH`: vacía o ausente = no se cambia. Al cambiarla se **cierran sus sesiones
    abiertas** (sus tokens se revocan).
  - No se recortan espacios: se guarda tal como se escribió.
- **Estados** (`users.status`):

  | Cambio | `SALES` | `ADMIN` |
  | --- | --- | --- |
  | `ACTIVE` ↔ `SUSPENDED` (activar / desactivar) | ✅ | ✅ |
  | Poner `BLOCKED` | ❌ 403 | ✅ |
  | Cambiar el estado de un `BLOCKED` | ❌ 403 | ✅ |

  Un vendedor sí puede corregir el contacto de un cliente bloqueado. Un cliente que no está
  `ACTIVE` no puede recibir ventas (`POST /sales` responde 400) ni iniciar sesión.
- Al registrar, el cliente siempre queda `ACTIVE` (el `status` enviado en el alta se ignora).
- Cambiar el rol sigue siendo solo del administrador (`/users`).
- La API recorta espacios, guarda el correo en minúsculas y los opcionales vacíos como `null`.
- El correo es único en todo el sistema (también contra empleados).

## `GET /customers`

Paginación opcional: `?page=1&size=20` (máximo 100).

```json
{
  "status": "ok",
  "data": [
    {
      "user_id": 5,
      "first_name": "Jorge",
      "paternal_last_name": "Sanchez",
      "maternal_last_name": "Diaz",
      "email": "customer@frija.com",
      "phone": "3315555555",
      "status": "ACTIVE"
    }
  ]
}
```

Para el selector de cliente en **Nueva Venta**, conviene mostrar solo los `ACTIVE`
(`POST /sales` rechaza clientes inactivos).

## `POST /customers`

```json
{
  "first_name": "Laura",
  "paternal_last_name": "Pérez",
  "maternal_last_name": "Gómez",
  "email": "laura@example.com",
  "phone": "6641234567",
  "password": "Cerveza2026"
}
```

Obligatorios: `first_name`, `paternal_last_name`, `email`. `password` es opcional. Respuesta `201`
(cabecera `Location: /customers/7`):

```json
{ "status": "ok", "message": "Customer registered", "ID": 7 }
```

## `PATCH /customers/{id}`

Se manda solo lo que cambia, por ejemplo `{ "phone": "6649998877" }`.
Para desactivar: `{ "status": "SUSPENDED" }`; para activar: `{ "status": "ACTIVE" }`.
Para cambiar la contraseña: `{ "password": "NuevaClave99" }`.
Responde `Customer updated`, o `No changes to apply` si los datos ya eran iguales.

## Errores

| Código | Mensaje de la API | Qué mostrar |
| --- | --- | --- |
| 400 | `Email already exists` | "Ese correo ya está registrado." |
| 400 | `email must be a valid email address` | "El correo no tiene un formato válido." |
| 400 | `first_name is required` | "El nombre es obligatorio." |
| 400 | `password must be at least 8 characters` | "La contraseña debe tener al menos 8 caracteres." |
| 400 | `Unknown field(s): role` | (el frontend no debe mandar ese campo) |
| 403 | `Only ADMIN can block a customer` | "Solo el administrador puede bloquear clientes." |
| 403 | `Only ADMIN can change the status of a blocked customer` | "Cliente bloqueado: solo el administrador puede cambiarlo." |
| 403 | `Only SALES and ADMIN users can manage customers` | "Tu usuario no puede manejar clientes." |
| 404 | `Customer not found` | "El cliente no existe." |

## Pantallas que ya lo usan

`app/MainSeller/Clients/` — lista (`page.tsx`), alta (`New/page.tsx`) y edición
(`[id]/page.tsx`), todas con el formulario compartido `customer_form.tsx`.
