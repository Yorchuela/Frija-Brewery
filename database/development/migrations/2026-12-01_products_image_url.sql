-- FRIJA BREWERY: imagen de producto por URL externa (2026-12-01)
--
-- Ejecutar UNA vez en la base de la VM con un usuario administrador de MariaDB
-- (frija_api no tiene permiso para modificar tablas):
--
--   sudo mariadb imported_beer_distributor_dev < 2026-12-01_products_image_url.sql
--
-- La columna es opcional (NULL = el producto se muestra con el icono de cerveza).

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS image_url VARCHAR(500) NULL AFTER sale_price;
