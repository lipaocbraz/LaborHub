-- Frente C: usuario, perfil, candidatura e notificacao (#22).
--
-- Esta metade do banco NAO compartilha tabela nenhuma com a metade de
-- mercado (fato_* e dim_*). Sao dois mundos: um e dado publico agregado do
-- governo, o outro e dado pessoal de quem usa o site. Manter separado
-- facilita responder a LGPD depois: apagar uma pessoa nao toca em estatistica.
--
-- As exigencias da #25 estao embutidas aqui em vez de viradas depois, porque
-- adicionar LGPD num modelo pronto e refazer o modelo.

BEGIN;

-- ---------------------------------------------------------------- usuario
CREATE TABLE IF NOT EXISTS usuario (
  id             bigserial PRIMARY KEY,
  email          text        NOT NULL,
  -- Hash, nunca a senha. A aplicacao usa bcrypt ou argon2; o banco so guarda
  -- o resultado. Nome do campo deixa isso explicito para quem ler depois.
  senha_hash     text        NOT NULL,
  nome           text        NOT NULL,
  criado_em      timestamptz NOT NULL DEFAULT now(),
  atualizado_em  timestamptz NOT NULL DEFAULT now(),
  -- LGPD, direito de eliminacao: a pessoa pede exclusao e a linha e marcada
  -- aqui. O expurgo de verdade e um processo separado, para nao perder o
  -- rastro de que a exclusao foi pedida e quando.
  excluido_em    timestamptz
);

-- Email unico apenas entre contas vivas: assim a pessoa que excluiu a conta
-- pode se cadastrar de novo com o mesmo email.
CREATE UNIQUE INDEX IF NOT EXISTS usuario_email_vivo
  ON usuario (lower(email)) WHERE excluido_em IS NULL;

-- ----------------------------------------------------------------- perfil
-- Um perfil por usuario. Separado de usuario de proposito: usuario e
-- identidade (login), perfil e o que a pessoa conta sobre a carreira dela.
-- Apagar o perfil sem apagar a conta e um pedido plausivel.
CREATE TABLE IF NOT EXISTS perfil (
  usuario_id   bigint PRIMARY KEY REFERENCES usuario(id) ON DELETE CASCADE,
  -- Carreira e cidade de interesse. Apontam para as dimensoes de mercado,
  -- mas sem chave estrangeira: a tabela dim_ocupacao e recarregada pela
  -- ingestao, e um FK faria a carga de dado publico travar por causa de
  -- perfil de usuario. A aplicacao valida.
  cod_cbo      integer,
  cod_ibge     integer,
  nivel        text CHECK (nivel IN ('estagiario','junior','pleno','senior')),
  resumo       text,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------ candidatura
-- ATENCAO, LIMITACAO CONHECIDA
--
-- Nao existe vaga real no banco. CAGED e RAIS sao bases nao-identificadas:
-- nenhuma das 28 e 62 colunas traz empregador ou vaga aberta. As propostas
-- que aparecem no site hoje sao exemplos em frontend/src/data/mock.js.
--
-- Por isso a candidatura guarda uma referencia SOLTA (proposta_ref, texto),
-- e nao uma FK para uma tabela de vagas que nao existe. Quando houver fonte
-- real de vagas, isso vira FK; ate la, o modelo nao finge que ja tem.
CREATE TABLE IF NOT EXISTS candidatura (
  id           bigserial PRIMARY KEY,
  usuario_id   bigint NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  proposta_ref text   NOT NULL,
  situacao     text   NOT NULL DEFAULT 'enviada'
               CHECK (situacao IN ('enviada','em_analise','recusada','aceita','retirada')),
  criado_em    timestamptz NOT NULL DEFAULT now(),
  -- A mesma pessoa nao se candidata duas vezes a mesma proposta.
  UNIQUE (usuario_id, proposta_ref)
);

CREATE INDEX IF NOT EXISTS candidatura_por_usuario
  ON candidatura (usuario_id, criado_em DESC);

-- ----------------------------------------------------------- notificacao
CREATE TABLE IF NOT EXISTS notificacao (
  id         bigserial PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  texto      text   NOT NULL,
  lida_em    timestamptz,
  criado_em  timestamptz NOT NULL DEFAULT now()
);

-- A consulta que a tela faz: as nao lidas desta pessoa, mais recentes antes.
CREATE INDEX IF NOT EXISTS notificacao_nao_lidas
  ON notificacao (usuario_id, criado_em DESC) WHERE lida_em IS NULL;

-- -------------------------------------------------------------- sessao
-- Guarda o hash do refresh token, nunca o token. Vazamento do banco nao
-- deve entregar sessao de ninguem.
CREATE TABLE IF NOT EXISTS sessao (
  id          bigserial PRIMARY KEY,
  usuario_id  bigint NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash  text   NOT NULL UNIQUE,
  expira_em   timestamptz NOT NULL,
  criado_em   timestamptz NOT NULL DEFAULT now(),
  revogado_em timestamptz
);

CREATE INDEX IF NOT EXISTS sessao_viva
  ON sessao (usuario_id) WHERE revogado_em IS NULL;

COMMIT;
