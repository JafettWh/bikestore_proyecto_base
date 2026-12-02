USE bikestore;

-- Ejecutar una sola vez sobre el esquema actual.
-- Permite que cada pedido conserve un registro por cada método utilizado.
ALTER TABLE pedido
  MODIFY metodo_pago ENUM('card', 'pse', 'cash', 'mixed') NOT NULL;

ALTER TABLE pago
  DROP INDEX id_pedido,
  MODIFY metodo_pago ENUM('card', 'pse', 'cash') NOT NULL,
  ADD CONSTRAINT chk_payments_amount CHECK (valor_pago > 0),
  ADD CONSTRAINT chk_payments_bank CHECK (
    (metodo_pago = 'pse' AND banco_origen IS NOT NULL AND CHAR_LENGTH(TRIM(banco_origen)) BETWEEN 1 AND 100)
    OR (metodo_pago IN ('card', 'cash') AND banco_origen IS NULL)
  ),
  ADD INDEX idx_payments_order (id_pedido);
