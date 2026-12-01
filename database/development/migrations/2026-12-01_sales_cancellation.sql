-- FRIJA BREWERY: cancelación de ventas con motivo (2026-12-01)
--
-- Ejecutar UNA vez en la base de la VM con un usuario administrador de MariaDB
-- (frija_api no tiene permiso para modificar tablas):
--
--   sudo mariadb imported_beer_distributor_dev < 2026-12-01_sales_cancellation.sql
--
-- Las tres columnas son opcionales: solo se llenan cuando un administrador
-- cancela la venta desde Reportes (POST /sales/{id}/cancel).

ALTER TABLE sales
    ADD COLUMN IF NOT EXISTS cancellation_reason VARCHAR(255) NULL AFTER status,
    ADD COLUMN IF NOT EXISTS cancelled_at DATETIME NULL AFTER cancellation_reason,
    ADD COLUMN IF NOT EXISTS cancelled_by INT UNSIGNED NULL AFTER cancelled_at;

ALTER TABLE sales
    ADD CONSTRAINT fk_sale_cancelled_by
        FOREIGN KEY IF NOT EXISTS (cancelled_by) REFERENCES users(user_id);
