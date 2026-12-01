-- CNPJ liga o papel às demonstrações financeiras da CVM.
ALTER TABLE ativos ADD COLUMN cnpj TEXT;

-- Lucro, patrimônio e ações do último balanço publicado, com LPA e VPA.
CREATE TABLE fundamentos (
  ativo_id         INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  data_referencia  DATE NOT NULL,
  tipo_documento   TEXT NOT NULL,
  lucro_12m        NUMERIC(20,2),
  patrimonio       NUMERIC(20,2),
  acoes            BIGINT,
  lpa              NUMERIC(14,6),
  vpa              NUMERIC(14,6),
  coletado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ativo_id, data_referencia)
);
