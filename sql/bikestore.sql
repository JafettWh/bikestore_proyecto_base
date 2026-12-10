CREATE DATABASE IF NOT EXISTS bikestore
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE bikestore;

/*------------------------------------------------------------------------------*/
/*----------------------- TABLAS DE BIKESTORE ----------------------------------*/
/*------------------------------------------------------------------------------*/

CREATE TABLE IF NOT EXISTS rol (
  id_rol INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre_rol ENUM('admin', 'cliente') NOT NULL UNIQUE,
  crud_create BOOLEAN NOT NULL DEFAULT FALSE,
  crud_read BOOLEAN NOT NULL DEFAULT TRUE,
  crud_update BOOLEAN NOT NULL DEFAULT FALSE,
  crud_delete BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS usuario (
  id_usuario BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_rol INT UNSIGNED NOT NULL,
  nombre_usuario VARCHAR(120) NOT NULL,
  correo_usuario VARCHAR(254) NOT NULL UNIQUE,
  contraseña_hash VARCHAR(255) NOT NULL,
  telefono_usuario VARCHAR(32) NULL,
  direccion_detallada VARCHAR(255) NULL,
  barrio VARCHAR(120) NULL,
  ciudad VARCHAR(100) NULL,
  departamento VARCHAR(100) NULL,
  codigo_recuperacion_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  fecha_vencimiento DATETIME NULL,
  intentos TINYINT UNSIGNED NOT NULL DEFAULT 0,
  estado_usuario ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  CONSTRAINT fk_users_role FOREIGN KEY (id_rol) REFERENCES rol(id_rol),
  INDEX idx_users_status_role (estado_usuario, id_rol)
);

CREATE TABLE IF NOT EXISTS seccion (
  id_seccion INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre_seccion VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS categoria (
  id_categoria INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_seccion INT UNSIGNED NOT NULL,
  nombre_categoria VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_category_section_name (id_seccion, nombre_categoria),
  CONSTRAINT fk_categories_section FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion)
);

CREATE TABLE IF NOT EXISTS producto (
  id_producto BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_categoria INT UNSIGNED NOT NULL,
  nombre_producto VARCHAR(160) NOT NULL,
  descripcion_general TEXT NOT NULL,
  especificaciones_tecnicas JSON NULL,
  precio_producto DECIMAL(12, 2) NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  etiqueta VARCHAR(40) NULL,
  estado_producto ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  motivo_inactivacion VARCHAR(500) NULL,
  CONSTRAINT fk_products_category FOREIGN KEY (id_categoria) REFERENCES categoria(id_categoria),
  CONSTRAINT chk_products_price CHECK (precio_producto > 0),
  CONSTRAINT chk_products_stock CHECK (stock >= 0),
  INDEX idx_products_status_category (estado_producto, id_categoria),
  FULLTEXT INDEX idx_products_search (nombre_producto, descripcion_general)
);

CREATE TABLE IF NOT EXISTS imagen_producto (
  id_imagen BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_producto BIGINT UNSIGNED NOT NULL,
  imagen_producto VARCHAR(500) NOT NULL,
  CONSTRAINT fk_product_image_values_product FOREIGN KEY (id_producto) REFERENCES producto(id_producto) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS talla_producto (
  id_talla BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_producto BIGINT UNSIGNED NOT NULL,
  talla_producto VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_product_size (id_producto, talla_producto),
  CONSTRAINT fk_product_sizes_product FOREIGN KEY (id_producto) REFERENCES producto(id_producto) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pedido (
  id_pedido BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_usuario BIGINT UNSIGNED NOT NULL,
  estado_pedido ENUM('paid', 'cancelled') NOT NULL DEFAULT 'paid',
  estado_logistico ENUM('empaquetado', 'en camino', 'entregado', 'retornado') NOT NULL DEFAULT 'empaquetado',
  fecha_pedido TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
  INDEX idx_orders_date_status (fecha_pedido, estado_pedido),
  INDEX idx_orders_user_date (id_usuario, fecha_pedido)
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
  id_detalle_pedido BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_pedido BIGINT UNSIGNED NOT NULL,
  id_producto BIGINT UNSIGNED NOT NULL,
  cantidad INT UNSIGNED NOT NULL,
  precio_unitario DECIMAL(12, 2) NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (id_producto) REFERENCES producto(id_producto),
  CONSTRAINT chk_order_item_quantity CHECK (cantidad > 0),
  INDEX idx_order_items_product (id_producto)
);

CREATE TABLE IF NOT EXISTS pago (
  id_pago BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_pedido BIGINT UNSIGNED NOT NULL,
  valor_pago DECIMAL(12, 2) NOT NULL,
  metodo_pago ENUM('card', 'pse', 'cash') NOT NULL,
  banco_origen VARCHAR(100) NULL,
  fecha_pago TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_order FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido),
  CONSTRAINT chk_payments_amount CHECK (valor_pago > 0),
  CONSTRAINT chk_payments_bank CHECK (
    (metodo_pago = 'pse' AND banco_origen IS NOT NULL AND CHAR_LENGTH(TRIM(banco_origen)) BETWEEN 1 AND 100)
    OR (metodo_pago IN ('card', 'cash') AND banco_origen IS NULL)
  ),
  INDEX idx_payments_order (id_pedido)
);

/*------------------------------------------------------------------------------*/
/*--------------------------- INSERCIONES --------------------------------------*/
/*------------------------------------------------------------------------------*/

INSERT INTO rol (nombre_rol, crud_create, crud_read, crud_update, crud_delete)
VALUES
  ('admin', TRUE, TRUE, TRUE, TRUE),
  ('cliente', FALSE, TRUE, FALSE, FALSE)
ON DUPLICATE KEY UPDATE
  crud_create = VALUES(crud_create),
  crud_read = VALUES(crud_read),
  crud_update = VALUES(crud_update),
  crud_delete = VALUES(crud_delete);

INSERT INTO seccion (nombre_seccion)
VALUES ('Bicicletas'), ('Componentes'), ('Accesorios')
ON DUPLICATE KEY UPDATE nombre_seccion = VALUES(nombre_seccion);

INSERT INTO categoria (id_seccion, nombre_categoria)
SELECT s.id_seccion, c.nombre_categoria
FROM seccion s
JOIN (
  SELECT 'Bicicletas' AS section_name, 'Montaña' AS nombre_categoria UNION ALL
  SELECT 'Bicicletas', 'Carretera / Ruta' UNION ALL
  SELECT 'Bicicletas', 'Carretera / Endurance' UNION ALL
  SELECT 'Bicicletas', 'Gravel' UNION ALL
  SELECT 'Bicicletas', 'E-Bike' UNION ALL
  SELECT 'Componentes', 'Transmisión' UNION ALL
  SELECT 'Componentes', 'Bielas' UNION ALL
  SELECT 'Componentes', 'Ruedas' UNION ALL
  SELECT 'Componentes', 'Asiento' UNION ALL
  SELECT 'Componentes', 'Manubrio' UNION ALL
  SELECT 'Componentes', 'Cassette' UNION ALL
  SELECT 'Accesorios', 'Iluminación' UNION ALL
  SELECT 'Accesorios', 'Protección' UNION ALL
  SELECT 'Accesorios', 'Hidratación' UNION ALL
  SELECT 'Accesorios', 'Tecnología' UNION ALL
  SELECT 'Accesorios', 'Herramientas' UNION ALL
  SELECT 'Accesorios', 'Sensores'
) c ON c.section_name = s.nombre_seccion
ON DUPLICATE KEY UPDATE nombre_categoria = VALUES(nombre_categoria);

INSERT INTO producto (id_categoria, nombre_producto, descripcion_general, especificaciones_tecnicas, precio_producto, stock, etiqueta)
SELECT c.id_categoria, seed.name, seed.description, seed.specs, seed.price, seed.stock, seed.etiqueta
FROM (
  SELECT 'Bicicletas' AS section_name, 'Montaña' AS category_name,
    'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.' AS name,
    'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.' AS description,
    JSON_OBJECT('cuadro', 'Carbono', 'suspension', 'Delantera') AS specs,
    4599000 AS price, 5 AS stock, 'Nuevo' AS etiqueta
  UNION ALL
  SELECT 'Bicicletas', 'Carretera / Ruta', 'Bicicleta de ruta de alto rendimiento',
    'Bicicleta de ruta ligera para entrenamiento y competencia.',
    JSON_OBJECT('cuadro', 'Carbono', 'transmision', '12 velocidades'),
    5200000, 3, 'Más Vendido'
  UNION ALL
  SELECT 'Bicicletas', 'Gravel', 'Bicicleta gravel para aventura',
    'Bicicleta versátil para carretera y caminos destapados.',
    JSON_OBJECT('cuadro', 'Carbono', 'uso', 'Gravel'),
    2899000, 7, 'Aventura'
  UNION ALL
  SELECT 'Componentes', 'Ruedas', 'Ruedas de carbono para bicicleta',
    'Juego de ruedas tubeless ready.',
    JSON_OBJECT('material', 'Carbono', 'tipo', 'Tubeless'),
    2450000, 4, NULL
  UNION ALL
  SELECT 'Accesorios', 'Protección', 'Casco de ciclismo con sistema MIPS',
    'Casco liviano con ventilación optimizada y protección MIPS.',
    JSON_OBJECT('proteccion', 'MIPS'),
    620000, 10, 'Seguridad'
) seed
JOIN seccion s ON s.nombre_seccion = seed.section_name
JOIN categoria c ON c.id_seccion = s.id_seccion AND c.nombre_categoria = seed.category_name
WHERE NOT EXISTS (SELECT 1 FROM producto LIMIT 1);

INSERT INTO producto (id_categoria, nombre_producto, descripcion_general, especificaciones_tecnicas, precio_producto, stock, etiqueta)
SELECT c.id_categoria, seed.name, seed.description, seed.specs, seed.price, seed.stock, seed.etiqueta
FROM (
  SELECT 'Bicicletas' AS section_name, 'Carretera / Endurance' AS category_name,
    'Bicicleta de ruta endurance de carbono' AS name,
    'Bicicleta de ruta de carbono diseñada para recorridos largos y mayor comodidad.' AS description,
    JSON_OBJECT('cuadro', 'Carbono', 'transmision', 'Shimano 105 de 12 velocidades', 'frenos', 'Disco hidráulico') AS specs,
    4899000 AS price, 4 AS stock, 'Resistencia' AS etiqueta
  UNION ALL
  SELECT 'Bicicletas', 'E-Bike', 'Bicicleta eléctrica urbana',
    'Bicicleta eléctrica para movilidad diaria con asistencia al pedaleo.',
    JSON_OBJECT('motor', '250 W', 'bateria', '500 Wh', 'asistencia', '5 niveles'),
    6799000, 3, 'Eléctrica'
  UNION ALL
  SELECT 'Componentes', 'Bielas', 'Bielas de carbono para 12 velocidades',
    'Juego de bielas livianas de carbono compatible con transmisiones de 12 velocidades.',
    JSON_OBJECT('material', 'Carbono', 'velocidades', 12, 'longitud', '172.5 mm'),
    1250000, 6, 'Ligero'
  UNION ALL
  SELECT 'Componentes', 'Manubrio', 'Manubrio aerodinámico de carbono',
    'Manubrio de ruta de carbono con perfil aerodinámico.',
    JSON_OBJECT('material', 'Carbono', 'ancho', '400 mm', 'tipo', 'Ruta'),
    785000, 7, 'Aerodinámico'
  UNION ALL
  SELECT 'Componentes', 'Cassette', 'Cassette de 12 velocidades 10-51T',
    'Cassette de amplio rango para ascensos y cambios precisos.',
    JSON_OBJECT('velocidades', 12, 'rango', '10-51T', 'material', 'Acero'),
    495000, 8, '12 velocidades'
  UNION ALL
  SELECT 'Componentes', 'Transmisión', 'Cadena para transmisión de 12 velocidades',
    'Cadena para bicicleta de 12 velocidades con acabado resistente al desgaste.',
    JSON_OBJECT('velocidades', 12, 'eslabones', 126, 'compatibilidad', 'Ruta y montaña'),
    189000, 12, 'Durabilidad'
  UNION ALL
  SELECT 'Accesorios', 'Iluminación', 'Luces LED recargables delantera y trasera',
    'Juego de luces recargables para mejorar la visibilidad en recorridos urbanos.',
    JSON_OBJECT('tipo', 'LED', 'recarga', 'USB', 'incluye', 'Luz delantera y trasera'),
    165000, 15, 'USB'
  UNION ALL
  SELECT 'Accesorios', 'Protección', 'Casco aero con protección MIPS',
    'Casco aerodinámico con ventilación y sistema de protección MIPS.',
    JSON_OBJECT('proteccion', 'MIPS', 'uso', 'Ruta', 'ajuste', 'Graduable'),
    520000, 8, 'MIPS'
  UNION ALL
  SELECT 'Accesorios', 'Protección', 'Guantes de ciclismo con acolchado',
    'Guantes transpirables con acolchado para mejorar el agarre y la comodidad.',
    JSON_OBJECT('uso', 'Ruta y montaña', 'material', 'Textil transpirable', 'cierre', 'Ajustable'),
    89000, 20, 'Confort'
  UNION ALL
  SELECT 'Accesorios', 'Herramientas', 'Kit portátil de herramientas para bicicleta',
    'Kit compacto de herramientas y parches para reparaciones durante el recorrido.',
    JSON_OBJECT('tipo', 'Multiherramienta', 'incluye', 'Llaves Allen y parches', 'portatil', TRUE),
    135000, 9, 'Multiuso'
  UNION ALL
  SELECT 'Accesorios', 'Tecnología', 'Ciclocomputador GPS para ciclismo',
    'Ciclocomputador GPS para consultar distancia, velocidad y navegación.',
    JSON_OBJECT('conectividad', 'GPS', 'funciones', 'Distancia, velocidad y navegación', 'bateria', 'Recargable'),
    759000, 5, 'GPS'
  UNION ALL
  SELECT 'Accesorios', 'Hidratación', 'Portacaramañola de carbono',
    'Portacaramañola liviano de carbono para cuadro de bicicleta.',
    JSON_OBJECT('material', 'Carbono', 'montaje', 'Cuadro', 'uso', 'Ruta y montaña'),
    85000, 10, 'Ultraligero'
) seed
JOIN seccion s ON s.nombre_seccion = seed.section_name
JOIN categoria c ON c.id_seccion = s.id_seccion AND c.nombre_categoria = seed.category_name
WHERE NOT EXISTS (
  SELECT 1 FROM producto existing
  WHERE existing.nombre_producto = seed.name
);

INSERT INTO imagen_producto (id_producto, imagen_producto)
SELECT p.id_producto, seed.image
FROM (
  SELECT 'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.' AS product_name, '/assets/products/img-030.jpg' AS image UNION ALL
  SELECT 'Bicicleta de ruta de alto rendimiento', '/assets/products/img-031.jpg' UNION ALL
  SELECT 'Bicicleta gravel para aventura', '/assets/products/img-033.jpg' UNION ALL
  SELECT 'Ruedas de carbono para bicicleta', '/assets/products/img-013.jpg' UNION ALL
  SELECT 'Casco de ciclismo con sistema MIPS', '/assets/products/img-039.jpg' UNION ALL
  SELECT 'Bicicleta de ruta endurance de carbono', '/assets/products/img-032.jpg' UNION ALL
  SELECT 'Bicicleta eléctrica urbana', '/assets/products/img-009.jpg' UNION ALL
  SELECT 'Bielas de carbono para 12 velocidades', '/assets/products/img-011.jpg' UNION ALL
  SELECT 'Manubrio aerodinámico de carbono', '/assets/products/img-015.jpg' UNION ALL
  SELECT 'Cassette de 12 velocidades 10-51T', '/assets/products/img-016.jpg' UNION ALL
  SELECT 'Cadena para transmisión de 12 velocidades', '/assets/products/img-010.jpg' UNION ALL
  SELECT 'Luces LED recargables delantera y trasera', '/assets/products/img-019.jpg' UNION ALL
  SELECT 'Casco aero con protección MIPS', '/assets/products/img-017.jpg' UNION ALL
  SELECT 'Guantes de ciclismo con acolchado', '/assets/products/img-018.jpg' UNION ALL
  SELECT 'Kit portátil de herramientas para bicicleta', '/assets/products/img-020.jpg' UNION ALL
  SELECT 'Ciclocomputador GPS para ciclismo', '/assets/products/img-022.jpg' UNION ALL
  SELECT 'Portacaramañola de carbono', '/assets/products/img-021.jpg'
) seed
JOIN producto p ON p.nombre_producto = seed.product_name
WHERE NOT EXISTS (
  SELECT 1 FROM imagen_producto i
  WHERE i.id_producto = p.id_producto AND i.imagen_producto = seed.image
);

INSERT INTO talla_producto (id_producto, talla_producto)
SELECT p.id_producto, sizes.name
FROM producto p
JOIN (
  SELECT 'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.' AS product_name, 'S' AS name UNION ALL
  SELECT 'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.', 'M' UNION ALL
  SELECT 'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.', 'L' UNION ALL
  SELECT 'Bicicleta de montaña con cuadro de carbono y suspensión para rutas exigentes.', 'XL' UNION ALL
  SELECT 'Bicicleta de ruta de alto rendimiento', '54 cm' UNION ALL
  SELECT 'Bicicleta de ruta de alto rendimiento', '56 cm' UNION ALL
  SELECT 'Bicicleta de ruta endurance de carbono', '50 cm' UNION ALL
  SELECT 'Bicicleta de ruta endurance de carbono', '52 cm' UNION ALL
  SELECT 'Bicicleta de ruta endurance de carbono', '54 cm' UNION ALL
  SELECT 'Bicicleta de ruta endurance de carbono', '56 cm' UNION ALL
  SELECT 'Bicicleta eléctrica urbana', 'M' UNION ALL
  SELECT 'Bicicleta eléctrica urbana', 'L'
) sizes ON sizes.product_name = p.nombre_producto
ON DUPLICATE KEY UPDATE talla_producto = VALUES(talla_producto);