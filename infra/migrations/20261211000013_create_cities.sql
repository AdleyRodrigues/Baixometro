-- MVP Ceará: registro de municípios atendidos.
-- A cada nota salva, a cidade/UF resolvida do estabelecimento é conferida aqui;
-- se ainda não existir, é cadastrada automaticamente para alimentar o Radar.

-- Wrapper IMMUTABLE para permitir índice único funcional ignorando acentos no PostgreSQL.
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE PARALLEL SAFE STRICT AS
$$
    SELECT public.unaccent('public.unaccent', $1);
$$;

CREATE TABLE IF NOT EXISTS cities (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    state       VARCHAR(2) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Impede duplicatas ignorando acentos e caixa (ex: "São Paulo" x "Sao Paulo").
CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_unique_name_state
    ON cities (immutable_unaccent(lower(name)), lower(state));

CREATE INDEX IF NOT EXISTS idx_cities_state ON cities (lower(state));

-- Semente do MVP: Fortaleza/CE sempre disponível no Radar.
INSERT INTO cities (name, state)
SELECT 'FORTALEZA', 'CE'
WHERE NOT EXISTS (
    SELECT 1 FROM cities
    WHERE immutable_unaccent(lower(name)) = immutable_unaccent(lower('FORTALEZA'))
      AND lower(state) = 'ce'
);

-- Backfill: cidades já existentes nos estabelecimentos cadastrados.
INSERT INTO cities (name, state)
SELECT DISTINCT upper(btrim(s.city)), upper(btrim(s.state))
FROM stores s
WHERE s.city IS NOT NULL
  AND s.state IS NOT NULL
  AND btrim(s.city) <> ''
  AND length(btrim(s.state)) = 2
ON CONFLICT DO NOTHING;
