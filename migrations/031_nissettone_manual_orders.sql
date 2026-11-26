BEGIN;

ALTER TABLE nissettone_orders
  ADD COLUMN IF NOT EXISTS order_source TEXT NOT NULL DEFAULT 'ONLINE',
  ADD COLUMN IF NOT EXISTS manual_payment_method TEXT,
  ADD COLUMN IF NOT EXISTS manual_payment_date DATE,
  ADD COLUMN IF NOT EXISTS manual_payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS manual_created_by_operator_id UUID,
  ADD COLUMN IF NOT EXISTS manual_created_by_operator_name TEXT,
  ADD COLUMN IF NOT EXISTS stock_released_at TIMESTAMPTZ;

ALTER TABLE nissettone_orders
  ADD CONSTRAINT nissettone_orders_source_check
    CHECK (order_source IN ('ONLINE','MANUAL')),
  ADD CONSTRAINT nissettone_orders_manual_payment_method_check
    CHECK (manual_payment_method IS NULL OR manual_payment_method IN ('BANK_TRANSFER','CASH','OTHER')),
  ADD CONSTRAINT nissettone_orders_manual_source_check
    CHECK (
      (order_source='ONLINE' AND manual_payment_method IS NULL)
      OR
      (order_source='MANUAL' AND manual_payment_method IS NOT NULL AND provider IS NULL AND provider_environment IS NULL)
    );

CREATE INDEX IF NOT EXISTS nissettone_orders_source_idx
  ON nissettone_orders(order_source,created_at DESC);

COMMIT;
