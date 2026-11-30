-- Papéis acompanhados pelo radar.
CREATE TABLE ativos (
  id          SERIAL PRIMARY KEY,
  ticker      TEXT NOT NULL UNIQUE,
  setor       TEXT NOT NULL,
  acompanhar  BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Um preço por papel por dia de pregão.
CREATE TABLE precos_diarios (
  ativo_id    INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  data        DATE NOT NULL,
  abertura    NUMERIC(14,4),
  maxima      NUMERIC(14,4),
  minima      NUMERIC(14,4),
  fechamento  NUMERIC(14,4) NOT NULL,
  volume      BIGINT,
  PRIMARY KEY (ativo_id, data)
);

-- Proventos (dividendos e JCP) por data-com.
CREATE TABLE proventos (
  id          SERIAL PRIMARY KEY,
  ativo_id    INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  data_com    DATE NOT NULL,
  valor       NUMERIC(16,8) NOT NULL,
  fonte       TEXT NOT NULL,
  UNIQUE (ativo_id, data_com, valor)
);

-- Registro de cada execução do coletor.
CREATE TABLE coletas (
  id             SERIAL PRIMARY KEY,
  iniciada_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  finalizada_em  TIMESTAMPTZ,
  status         TEXT NOT NULL DEFAULT 'rodando',
  detalhes       JSONB
);
