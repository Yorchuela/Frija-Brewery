# API de ventas — contrato para el frontend

Endpoints del panel del vendedor. Todos requieren `Authorization: Bearer <token>`.
Los montos viajan como **string con 2 decimales** (`"127.60"`) en las respuestas,
para no perder precisión; en las peticiones se mandan como número (`27.60`).

| Método | Ruta | Quién | Qué hace |
| --- | --- | --- | --- |
| `POST` | `/sales` | solo `SALES` | Registra una venta ya pagada |
| `GET` | `/sales` | `SALES` (solo las suyas), `ADMIN` (todas) | Historial, de la más reciente a la más antigua |
| `GET` | `/sales/{id}` | `SALES` (solo las suyas), `ADMIN` | Detalle con productos y pagos |

No hay `PUT`, `PATCH` ni `DELETE`: una venta registrada no se modifica (responde 405).

## Reglas de negocio

- El vendedor **solo vende en su sucursal**: la API la toma de su usuario (`users.branch_id`),
  nunca del navegador. Si no tiene sucursal, la venta se rechaza.
- **Se paga al vender**: la venta queda `PAID` y cada pago `COMPLETED`.
- Se pueden **combinar métodos de pago** (`CASH`, `CARD`, `TRANSFER`); la suma debe ser
  **exactamente** el total, al centavo.
- **Precios, IVA (16 %) y total los calcula la API** con los precios de la base. El frontend
  puede mostrar un total estimado, pero el que vale es el de la respuesta.
- Se descuenta el inventario de la sucursal y se registra un movimiento `OUT` con razón
  `Venta #<id>`. Si no alcanza el stock, no se guarda nada.
- Solo se pueden vender productos `ACTIVE`. El cliente es opcional (`null` = público general);
  si se manda, debe ser un usuario `CUSTOMER` activo.

## `POST /sales`

```json
{
  "customer_id": 5,
  "items": [
    { "product_id": 5, "quantity": 2 }
  ],
  "payments": [
    { "method": "CASH", "amount": 100 },
    { "method": "CARD", "amount": 27.60 }
  ]
}
```

- `customer_id`: entero o `null` (opcional).
- `items`: de 1 a 100 líneas; `quantity` entre 1 y 65,535. Un producto repetido se suma en una línea.
- `payments`: de 1 a 10 pagos; `amount` mayor que 0 y con máximo 2 decimales.
- Cualquier otro campo (`total`, `branch_id`, `unit_price`…) se rechaza con 400.

Respuesta `201` (con cabecera `Location: /sales/7`):

```json
{ "status": "ok", "message": "Sale registered", "ID": 7 }
```

## `GET /sales`

Paginación opcional: `?page=1&size=20` (máximo 100).

```json
{
  "status": "ok",
  "data": [
    {
      "sale_id": 7,
      "sale_date": "2026-12-01T05:40:00Z",
      "branch_id": 3,
      "branch_name": "Monterrey Branch",
      "salesperson_id": 4,
      "salesperson_name": "Maria Fernandez",
      "customer_id": 5,
      "customer_name": "Jorge Sanchez",
      "subtotal": "110.00",
      "tax": "17.60",
      "total": "127.60",
      "status": "PAID",
      "payment_methods": ["CARD", "CASH"],
      "total_units": 2,
      "items": [
        { "product_id": 5, "product_name": "Guinness Draught", "quantity": 2,
          "unit_price": "55.00", "line_total": "110.00" }
      ]
    }
  ]
}
```

`sale_date` va en ISO 8601 UTC: `new Date(sale_date)` la muestra en la hora local del navegador.
`customer_name` es `null` cuando la venta fue a público general.
`items` y `total_units` (suma de cantidades) permiten armar el historial sin pedir cada venta.

## `GET /sales/{id}`

Los mismos campos que en la lista, más:

```json
"items": [
  { "product_id": 5, "product_name": "Guinness Draught", "quantity": 2,
    "unit_price": "55.00", "line_total": "110.00" }
],
"payments": [
  { "method": "CASH", "amount": "100.00", "status": "COMPLETED" },
  { "method": "CARD", "amount": "27.60",  "status": "COMPLETED" }
]
```

Una venta de otro vendedor responde 404, igual que una que no existe.

## Errores

Siempre `{"error": "mensaje"}`. Los que conviene mostrar al vendedor:

| Código | Mensaje de la API | Sugerencia para mostrar |
| --- | --- | --- |
| 400 | `Insufficient stock for Guinness Draught: 120 available, 121 requested` | "No hay suficiente Guinness Draught: quedan 120." |
| 400 | `Payments add up to 60.00 but the sale total is 63.80` | "Los pagos suman $60.00 y el total es $63.80." |
| 400 | `Guinness Extra Stout is not available for sale` | "Ese producto no está a la venta." |
| 400 | `Customer not found or inactive` | "El cliente no existe o está inactivo." |
| 400 | `Seller has no branch assigned` | "Tu usuario no tiene sucursal; contacta al administrador." |
| 400 | `items[0].quantity must be 1 or more` | Validación del formulario |
| 403 | `Only SALES users can register sales` | Solo vendedores pueden vender |
| 503 | `The inventory server of this branch is read-only; the sale was not registered` | "El inventario de la sucursal no está disponible; intenta más tarde." |

## Pantallas que ya lo usan

- `app/MainSeller/SalesHistory/sales_history.tsx` lee `sale_id`, `sale_date`, `customer_name`
  y `total` de `GET /sales`: ya coinciden con esta respuesta.
- `app/MainSeller/PointOfSale/page.tsx` (Nueva Venta) todavía usa datos de ejemplo; debe
  cargar `GET /products` y los clientes (`GET /customers`, ver `clientes.md`), y enviar
  `POST /sales` con el formato de arriba.
