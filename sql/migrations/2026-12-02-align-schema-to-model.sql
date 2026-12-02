USE bikestore;

CREATE TABLE imagen_producto (
  id_imagen BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_producto BIGINT UNSIGNED NOT NULL,
  imagen_producto VARCHAR(500) NOT NULL,
  CONSTRAINT fk_product_image_values_product FOREIGN KEY (id_producto) REFERENCES producto(id_producto) ON DELETE CASCADE
);

-- Keep the latest delivery details on the modeled user record before removing order snapshots.
UPDATE usuario u
JOIN (
  SELECT id_usuario, MAX(id_pedido) AS id_pedido
  FROM pedido
  GROUP BY id_usuario
) latest ON latest.id_usuario = u.id_usuario
JOIN pedido p ON p.id_pedido = latest.id_pedido
SET u.telefono_usuario = COALESCE(u.telefono_usuario, p.telefono_destinatario),
    u.direccion_detallada = COALESCE(u.direccion_detallada, p.dp_direccion_detallada),
    u.barrio = COALESCE(u.barrio, p.dp_barrio),
    u.ciudad = COALESCE(u.ciudad, p.dp_ciudad),
    u.departamento = COALESCE(u.departamento, p.dp_departamento);

INSERT INTO imagen_producto (id_producto, imagen_producto)
SELECT p.id_producto, p.imagen_producto
FROM producto p
WHERE p.imagen_producto IS NOT NULL;

INSERT INTO imagen_producto (id_producto, imagen_producto)
SELECT i.id_producto, i.url_imagen
FROM imagen i
WHERE NOT EXISTS (
  SELECT 1 FROM producto p
  WHERE p.id_producto = i.id_producto AND p.imagen_producto = i.url_imagen
)
ORDER BY i.id_producto, i.position, i.id_imagen;

DROP TABLE imagen;
RENAME TABLE talla TO talla_producto;
ALTER TABLE talla_producto
  RENAME COLUMN nombre_talla TO talla_producto;

ALTER TABLE usuario
  DROP COLUMN terms_accepted_at,
  DROP COLUMN codigo_recuperacion_verificado_en,
  DROP COLUMN created_at,
  DROP COLUMN updated_at;

ALTER TABLE usuario
  RENAME COLUMN codigo_recuperacion_vence TO fecha_vencimiento,
  RENAME COLUMN intentos_recuperacion TO intentos;

ALTER TABLE producto
  DROP COLUMN imagen_producto,
  DROP COLUMN created_at,
  DROP COLUMN updated_at;

ALTER TABLE pedido
  DROP COLUMN order_number,
  DROP COLUMN subtotal,
  DROP COLUMN shipping,
  DROP COLUMN total,
  DROP COLUMN nombre_destinatario,
  DROP COLUMN correo_destinatario,
  DROP COLUMN telefono_destinatario,
  DROP COLUMN dp_direccion_detallada,
  DROP COLUMN dp_barrio,
  DROP COLUMN dp_ciudad,
  DROP COLUMN dp_departamento,
  DROP COLUMN metodo_pago;

ALTER TABLE detalle_pedido
  DROP COLUMN nombre_producto,
  DROP COLUMN selected_size;
