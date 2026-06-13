-- Migration: add import expense catalog and purchase expense link
-- Run this in Supabase before using the compra import expense flow.

CREATE TABLE IF NOT EXISTS gastos_importacion_catalogo (
  id_gasto_importacion_catalogo BIGSERIAL PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS compras_gastos_importacion (
  id_compra_gasto_importacion BIGSERIAL PRIMARY KEY,
  id_compra INTEGER NOT NULL REFERENCES compras(id_compra) ON DELETE CASCADE,
  id_gasto_importacion_catalogo BIGINT NOT NULL REFERENCES gastos_importacion_catalogo(id_gasto_importacion_catalogo),
  monto NUMERIC(12,2) NOT NULL CHECK (monto >= 0),
  observacion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_compras_gastos_importacion_id_compra
  ON compras_gastos_importacion(id_compra);

CREATE INDEX IF NOT EXISTS idx_compras_gastos_importacion_id_catalogo
  ON compras_gastos_importacion(id_gasto_importacion_catalogo);

INSERT INTO gastos_importacion_catalogo (codigo, nombre, activo)
VALUES
  ('FLETE', 'Flete internacional', true),
  ('SEGURO', 'Seguro de transporte', true),
  ('DAI', 'DAI', true),
  ('AGENTE_ADUANAL', 'Honorarios agente aduanal', true),
  ('ALMACENAJE', 'Almacenaje y handling', true),
  ('TRANSPORTE', 'Transporte local a bodega', true),
  ('OTROS', 'Otros gastos de importacion', true)
ON CONFLICT (codigo) DO NOTHING;
