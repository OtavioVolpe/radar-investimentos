-- Resultado do cálculo de preço teto, um por papel, método e dia de pregão.
-- Guardar o histórico permite saber quando um papel mudou de faixa.
CREATE TABLE tetos (
  ativo_id         INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  data_referencia  DATE NOT NULL,
  metodo           TEXT NOT NULL,
  preco            NUMERIC(14,4) NOT NULL,
  teto             NUMERIC(14,4),
  margem           NUMERIC(10,6),
  sinal            TEXT NOT NULL,
  detalhes         JSONB,
  calculado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ativo_id, data_referencia, metodo)
);
