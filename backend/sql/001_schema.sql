-- LaborHub — schema do banco de dados
-- Proposta inicial para a issue #2. Mexer aqui exige avisar as 5 frentes.
--
-- Duas metades que NAO se conversam:
--   * tabelas dim_* e fato_*  -> a ingestao escreve, a API de mercado le
--   * tabelas de usuario      -> a API de usuario escreve e le
-- Nenhuma chave estrangeira cruza as duas metades de proposito: as frentes
-- ficam independentes e cada lado pode ser recarregado sem afetar o outro.

-- ---------------------------------------------------------------------------
-- DIMENSOES (traduzem os codigos do governo para nomes legiveis)
-- ---------------------------------------------------------------------------

-- ARMADILHA DOCUMENTADA: o CAGED usa codigo de municipio com 6 digitos e o
-- IBGE usa 7. Cruzar errado retorna zero linhas SEM dar erro nenhum.
-- Por isso guardamos os dois codigos, e so os dois.
CREATE TABLE IF NOT EXISTS dim_municipio (
    cod_ibge      INTEGER PRIMARY KEY,         -- 7 digitos, ex: 2611606 (Recife)
    cod_caged     INTEGER NOT NULL UNIQUE,     -- 6 digitos, ex: 261160
    nome          TEXT    NOT NULL,
    uf            CHAR(2) NOT NULL,
    regiao        TEXT    NOT NULL             -- Norte, Nordeste, ...
);
CREATE INDEX IF NOT EXISTS ix_municipio_caged ON dim_municipio (cod_caged);
CREATE INDEX IF NOT EXISTS ix_municipio_uf    ON dim_municipio (uf);

CREATE TABLE IF NOT EXISTS dim_ocupacao (
    cod_cbo       INTEGER PRIMARY KEY,         -- CBO 2002, 6 digitos
    nome          TEXT    NOT NULL,
    -- CBOs desativados ainda aparecem nos dados. Exemplo real:
    -- "Faxineiro (Desativado em 2010)", 2.092 registros em Recife em 09/2026.
    desativada    BOOLEAN NOT NULL DEFAULT FALSE,
    familia       TEXT                         -- primeiros 4 digitos, agrupador
);
CREATE INDEX IF NOT EXISTS ix_ocupacao_ativa ON dim_ocupacao (desativada) WHERE NOT desativada;

CREATE TABLE IF NOT EXISTS dim_setor (
    cod_secao     CHAR(1) PRIMARY KEY,         -- secao CNAE, ex: 'J'
    nome          TEXT    NOT NULL,
    -- os 4 setores que o README do projeto cita: TI, Agro, Energia, Industria
    setor_produto TEXT
);

-- ---------------------------------------------------------------------------
-- FATOS DE MERCADO (a Frente A escreve, a Frente B le)
-- ---------------------------------------------------------------------------

-- Uma linha por municipio x ocupacao x mes.
-- Nunca guardamos registro individual: 4,3 milhoes de linhas por mes nao
-- servem para nada em producao. Agregado, um mes cabe em poucos megabytes.
CREATE TABLE IF NOT EXISTS fato_mercado_mensal (
    competencia      CHAR(6)  NOT NULL,        -- AAAAMM, ex: '202609'
    cod_ibge         INTEGER  NOT NULL REFERENCES dim_municipio (cod_ibge),
    cod_cbo          INTEGER  NOT NULL REFERENCES dim_ocupacao  (cod_cbo),
    cod_secao        CHAR(1)           REFERENCES dim_setor     (cod_secao),

    admissoes        INTEGER  NOT NULL,
    desligamentos    INTEGER  NOT NULL,
    -- saldo = admissoes - desligamentos, ja com MOV + FOR - EXC aplicado
    saldo            INTEGER  NOT NULL,

    salario_mediano  NUMERIC(10,2),            -- mediana das admissoes do mes
    salario_p25      NUMERIC(10,2),
    salario_p75      NUMERIC(10,2),

    -- amostra = n de admissoes com salario valido. A API SEMPRE expoe isso:
    -- o produto promete honestidade, entao o usuario precisa saber quando o
    -- numero vem de pouca gente. Ver issue #20 (regra de amostra minima).
    amostra          INTEGER  NOT NULL,

    PRIMARY KEY (competencia, cod_ibge, cod_cbo)
);
CREATE INDEX IF NOT EXISTS ix_mercado_mun_cbo ON fato_mercado_mensal (cod_ibge, cod_cbo);
CREATE INDEX IF NOT EXISTS ix_mercado_comp    ON fato_mercado_mensal (competencia);

-- Estagiario / Junior / Pleno / Senior.
-- Esse recorte NAO existe pronto em nenhuma fonte publica. E derivado do
-- campo TEMP EMPR da RAIS (tempo de emprego) combinado com grau de instrucao.
-- O corte entre niveis e convencao NOSSA e precisa aparecer na tela.
-- Ver issues #12 e #13.
CREATE TABLE IF NOT EXISTS fato_faixa_nivel (
    ano              SMALLINT NOT NULL,        -- a RAIS e anual, nao mensal
    cod_ibge         INTEGER  NOT NULL REFERENCES dim_municipio (cod_ibge),
    cod_cbo          INTEGER  NOT NULL REFERENCES dim_ocupacao  (cod_cbo),
    nivel            TEXT     NOT NULL
        CHECK (nivel IN ('estagiario','junior','pleno','senior')),

    salario_min      NUMERIC(10,2) NOT NULL,   -- p10 da faixa
    salario_mediano  NUMERIC(10,2) NOT NULL,
    salario_max      NUMERIC(10,2) NOT NULL,   -- p90 da faixa
    amostra          INTEGER       NOT NULL,

    PRIMARY KEY (ano, cod_ibge, cod_cbo, nivel)
);

-- Controle de carga: o que já foi ingerido, de qual fonte, quando.
-- Serve para a carga ser idempotente e para a tela de Metodologia dizer
-- "dados de X a Y, atualizados em Z".
CREATE TABLE IF NOT EXISTS ingestao_log (
    id               SERIAL PRIMARY KEY,
    fonte            TEXT     NOT NULL,        -- 'caged', 'rais', 'ibge'
    competencia      TEXT     NOT NULL,
    linhas_lidas     BIGINT,
    linhas_gravadas  BIGINT,
    arquivos         TEXT,                     -- quais dos tres: MOV/FOR/EXC
    iniciado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
    concluido_em     TIMESTAMPTZ,
    erro             TEXT,
    UNIQUE (fonte, competencia)
);
