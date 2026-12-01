# Integracion de roles MANAGER e INVENTORY

## Desarrollo realizado

- 18 paginas nuevas.
- Dos layouts con menus de navegacion.
- Redireccion segun el rol del usuario.
- Reutilizacion de RoleGuard y SessionHeader.
- Indicadores operativos.
- Tablas con buscadores, filtros y paginacion.
- Exportacion CSV.
- Consulta de detalles de importaciones.
- Formularios de entradas, salidas y ajustes.

## Endpoints utilizados

GET /users/{id}
GET /products
GET /branches
GET /branches/{id}
GET /inventory/branch/{id}
GET /inventory-movements
GET /imports
GET /imports/{id}

## Pendientes de integracion

- Confirmar permisos del backend por rol y sucursal.
- Verificar las consultas con los servidores activos.
- Confirmar que las consultas devuelvan todos los registros necesarios.
- Conectar ventas, personal, clientes y envios del gerente.
- Habilitar el registro real mediante POST /inventory-movements.
- Validar la recepcion de importaciones mediante PATCH /imports/{id}.
- Mejorar la presentacion del detalle de importaciones.
- Validar el acceso con cuentas MANAGER e INVENTORY.

## Seguridad

Los formularios de movimientos funcionan en modo de validacion.
No realizan escrituras en la base de datos.

El filtrado por sucursal en el frontend no sustituye
la autorizacion que debe aplicar el backend.

## Pruebas realizadas

TypeScript: exitoso.
Next.js build: exitoso.
Pruebas con datos reales de los nuevos roles: pendientes.

No se modificaron archivos PHP ni la base de datos.