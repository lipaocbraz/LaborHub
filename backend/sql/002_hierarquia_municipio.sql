-- Hierarquia do IBGE em dim_municipio (issue #18).
--
-- A ingestao ja baixa microrregiao e mesorregiao da API do IBGE
-- (fontes/ibge.py), mas nao gravava. Com elas a API consegue "subir de
-- nivel" quando a amostra de um municipio e pequena: Olinda tem pouca gente
-- numa profissao, entao mostramos a Microrregiao do Recife com confianca.
--
-- Colunas opcionais e IF NOT EXISTS: quem ja tem o banco de pe so precisa
-- rodar este arquivo, sem `docker compose down -v`. A Frente A nao muda nada
-- alem de gravar as duas colunas (carregar.carregar_municipios).

ALTER TABLE dim_municipio ADD COLUMN IF NOT EXISTS microrregiao TEXT;
ALTER TABLE dim_municipio ADD COLUMN IF NOT EXISTS mesorregiao  TEXT;

CREATE INDEX IF NOT EXISTS ix_municipio_micro ON dim_municipio (uf, microrregiao);
CREATE INDEX IF NOT EXISTS ix_municipio_meso  ON dim_municipio (uf, mesorregiao);
