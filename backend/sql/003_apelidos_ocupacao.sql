-- Apelidos de ocupacao: o nome que a pessoa usa -> o codigo que o governo usa.
--
-- A CBO chama "desenvolvedor front-end" de "Programador de Internet". Quem
-- busca pelo nome de hoje nao encontra nada. Esta tabela resolve.
--
-- `exato = false` marca o caso em que NAO e a mesma profissao, so a mais
-- proxima que existe: "Cientista de Dados" aponta para "Administrador de
-- Banco de Dados" porque ciencia de dados nao existe na CBO. A API devolve
-- esse campo e a TELA PRECISA AVISAR, senao o produto mente.
--
-- A tabela e carregada pela ingestao (dicionarios.apelidos) a partir de
-- backend/ingestao/dicionarios/apelidos.csv, que e versionado no Git.

CREATE TABLE IF NOT EXISTS ocupacao_apelido (
    apelido       TEXT    NOT NULL,
    cod_cbo       INTEGER NOT NULL REFERENCES dim_ocupacao (cod_cbo),
    -- true  = mesma profissao, outro nome ("Dev")
    -- false = o mais proximo que existe, mas e outra coisa ("Cientista de Dados")
    exato         BOOLEAN NOT NULL,
    PRIMARY KEY (apelido, cod_cbo)
);

-- Busca sem acento e sem diferenciar maiuscula. unaccent exigiria extensao,
-- entao a ingestao grava uma coluna ja normalizada.
ALTER TABLE ocupacao_apelido
    ADD COLUMN IF NOT EXISTS apelido_busca TEXT;

CREATE INDEX IF NOT EXISTS ix_apelido_busca
    ON ocupacao_apelido (apelido_busca);
CREATE INDEX IF NOT EXISTS ix_apelido_cbo
    ON ocupacao_apelido (cod_cbo);
