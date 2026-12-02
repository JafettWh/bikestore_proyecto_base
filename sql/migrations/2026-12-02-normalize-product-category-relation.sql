USE bikestore;

-- Category already determines its section; remove the duplicated product-section reference.
ALTER TABLE producto
  DROP FOREIGN KEY fk_products_section,
  DROP FOREIGN KEY fk_products_category_section,
  DROP COLUMN id_seccion;

ALTER TABLE categoria
  DROP INDEX uq_categories_id_section;
