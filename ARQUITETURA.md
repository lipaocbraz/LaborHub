# LaborHub por dentro

Como o projeto funciona: visão geral, dados, banco, API, front e ferramentas.

Para as **regras de trabalho** (branch, PR, como usar o Claude), veja
[COMO-TRABALHAR.md](COMO-TRABALHAR.md).

---

## 1. O que o projeto é

Um hub de carreira para quem está entrando no mercado de trabalho, construído
sobre **dados públicos oficiais** do Ministério do Trabalho e Emprego.

A promessa central, e o que diferencia o projeto:

> A gente não inventa número. Todo dado vem de registro oficial, e quando não
> temos dado, a tela diz que não temos.

Isso não é slogan. É uma regra que já derrubou quatro números que estavam no
ar (veja o COMO-TRABALHAR.md) e que define decisões de arquitetura — por
exemplo, por que toda faixa salarial carrega o tamanho da amostra.

---

## 2. Visão geral da arquitetura

Três camadas independentes:

```
  ARQUIVOS DO GOVERNO          .7z, .txt, gigabytes
           |
           v
  [1] INGESTÃO (Python)        baixa, limpa, agrega
           |
           v
  [2] BANCO (PostgreSQL 16)    modelo estrela, 753 MB
           |
           v
  [3] API (NestJS)             expõe com Swagger
           |
           |  <--- Salários já consome; as outras telas não
           v
  [4] FRONT (React + Vite)     API, com queda para mock.js
```

**A tela de Salários já está ligada.** Ela busca em `/api/salarios/faixas`
e, se a API não responder, usa a cópia local de `frontend/src/data/mock.js`
— avisando na tela qual das duas está mostrando, para nunca passar número
velho como fresco.

O cliente fica em `frontend/src/api/mercado.js` e nunca lança: devolve
`{ ok, dado, erro }`. O hook `useFaixas` faz a escolha.

**As outras telas ainda leem só o mock.** Ligar cada uma é trabalho das
frentes que as tocam.

---

## 3. De onde vêm os dados

| Fonte | O que dá | Usado para |
|---|---|---|
| **Novo CAGED** | admissões e desligamentos, mês a mês | movimento do mercado |
| **RAIS** | vínculos ativos com salário | faixas salariais |
| **IBGE** | municípios, UF, região | hierarquia geográfica |

Classificações: **CBO 2002** para ocupação (212405 = "Desenvolvedor de
Software"), **CNAE** para setor.

### Duas limitações que você precisa conhecer

**1. As bases são não-identificadas.** CAGED tem 28 colunas e RAIS tem 62, e
nenhuma traz nome ou CNPJ de empregador. Conferimos coluna por coluna.

Consequência direta: **não dá para listar empresas reais nem vagas abertas a
partir delas.** A tela de Empresas usa exemplos, e isso está escrito na
própria tela. Se a sua frente precisar disso, traga para o grupo — vai
precisar de outra fonte.

**2. "Tempo de emprego" na RAIS é tempo no empregador atual**, não
experiência de carreira. Quem trocou de emprego aparece com pouco tempo mesmo
sendo sênior. Por isso toda faixa mostra o tamanho da amostra: 63 pessoas e
2.689 pessoas não merecem a mesma confiança.

---

## 4. A ingestão (Python)

Em `backend/ingestao/laborhub_ingestao/`.

| Módulo | O que faz |
|---|---|
| `cli.py` | linha de comando, o ponto de entrada |
| `config.py` | caminhos, URLs, nomes de arquivo |
| `fontes/caged.py` | baixa e descompacta o Novo CAGED |
| `fontes/rais.py` | lê a RAIS (latin-1, separado por vírgula) |
| `fontes/ibge.py` | municípios e hierarquia geográfica |
| `transformar.py` | limpa e agrega |
| `carregar.py` | grava no Postgres |
| `dicionarios.py` | de-para de códigos |

### Decisões que valem conhecer

**CAGED é MOV + FOR − EXC.** O movimento do mês é o arquivo principal mais as
declarações fora do prazo, menos as excluídas. Usar só o MOV subestima.

**Carga idempotente.** Roda duas vezes, resultado igual: os dados vão para uma
tabela temporária via `COPY` e entram com `INSERT ... ON CONFLICT`. Isso
importa porque a ingestão quebra no meio às vezes, e você precisa poder
rodar de novo sem duplicar.

**Teto de salário.** Existe um limite de R$ 1 milhão nos salários. Não é
paranoia: a carga quebrou de verdade num registro de **R$ 2,2 bilhões**, e
todo mês tem de 60 a 100 linhas acima de R$ 1 milhão. Salário absurdo é
ignorado no cálculo da mediana, mas a admissão continua contando — a pessoa
foi contratada de verdade.

---

## 5. O banco (PostgreSQL 16)

Modelo **estrela**: tabelas de fato com os números, dimensões com os nomes.

### Tabelas de fato

**`fato_mercado_mensal`** — o coração. Uma linha por mês + município +
ocupação + setor.

```
competencia, cod_ibge, cod_cbo, cod_secao,
admissoes, desligamentos, saldo,
salario_mediano, salario_p25, salario_p75
```

**`fato_faixa_nivel`** — faixas salariais da RAIS por nível.

```
ano, cod_ibge, cod_cbo, nivel,
salario_min, salario_mediano, salario_max, amostra
```

O campo `amostra` não é decoração: é o que permite a tela dizer "temos poucos
dados aqui" em vez de mostrar um número frágil como se fosse sólido.

### Dimensões

| Tabela | Conteúdo |
|---|---|
| `dim_municipio` | `cod_ibge`, `cod_caged`, nome, UF, região |
| `dim_ocupacao` | `cod_cbo`, nome, família, se está desativada |
| `dim_setor` | `cod_secao` (CNAE), nome, setor-produto |
| `ocupacao_apelido` | "dev" → 212405, para a busca por nome popular |

`dim_municipio` tem **dois** códigos de propósito: o IBGE e o do CAGED, que
não são iguais. O de-para vive aqui.

### Controle

`ingestao_log` registra cada carga: fonte, competência, linhas lidas, linhas
gravadas, início e fim. É como você descobre se um mês entrou torto.

### Volume atual

```
4.561.366   linhas em fato_mercado_mensal
26.167.839  admissões
12 meses    nov/2025 a out/2026
5.571       municípios
2.778       ocupações CBO
73.920      faixas salariais
753 MB      total
```

### Como abrir o banco

```bash
docker exec -it laborhub-db psql -U laborhub -d laborhub
```

---

## 6. A API (NestJS 10 + TypeScript)

Em `backend/api/src`. Documentação Swagger em `/api` quando sobe.

| Rota | O que devolve |
|---|---|
| `GET /saude` | se a API e o banco respondem |
| `GET /ocupacoes` | lista de ocupações CBO |
| `GET /busca/ocupacoes` | busca por nome, inclusive apelido |
| `GET /salarios/faixas` | faixas salariais por ocupação e região |
| `POST /labi/entender` | qual das perguntas com dado a pessoa fez ao Labi (#31) |

### O que ainda não existe

- `GET /comparar` — duas carreiras lado a lado (#17)
- `GET /regioes` — hierarquia do IBGE para o mapa (#18)
- `GET /oportunidades` — carreiras pouco conhecidas (#19)
- Tudo de área do usuário: auth, perfil, candidatura (#21 a #25)
- Conversa com profissionais reais no mentor de bolso (#32, próximas versões)

---

## 7. O front (React 18 + Vite 5)

Em `frontend/src`.

| Rota | Tela |
|---|---|
| `/` | Home |
| `/propostas` | vagas e estágios, com filtros |
| `/salarios` | faixas por carreira e nível, com comparação |
| `/empresas` | empresas (exemplos, não dado real) |
| `/global` | mapa mundial |
| `/perfil` | perfil da pessoa |
| `/notificacoes` | notificações |
| `/sobre` | sobre o projeto |

### O Labi

O mascote é trabalho do Braz: coruja desenhada em camadas, seis animações
(idle, takeoff, fly, land, hop, spin), física de voo e rastreamento de olhos.

O código de voo dele vive **intacto** em `frontend/public/labi/labi-voo.js` —
o componente React só monta a marcação que o script espera e o carrega. Não
foi reescrito de propósito: são 179 linhas de física, e traduzir para React
seria reescrever o trabalho dele com chance alta de quebrar em silêncio.

Interação: **um toque abre a conversa, segurar faz voar.**

O painel de conversa tem 5 perguntas prontas, com respostas tiradas do dado
real e a fonte em cada uma, e um **campo de pergunta livre** (#31).

A equipe decidiu na #28 que, nesta versão, o Labi é uma **IA restrita**:

1. A pessoa digita, por exemplo, "compensa ficar em Recife sendo dev?".
2. O front manda a frase para `POST /api/labi/entender`.
3. A API devolve só **qual** das 5 perguntas é (`vale-sair`) e a carreira
   citada (`212405`). Com `LABI_ANTHROPIC_API_KEY` no `.env`, quem entende é
   um modelo (Claude Haiku 5.5); sem a chave, são palavras-chave.
4. O front monta a resposta com a mesma função de sempre, em
   `frontend/src/data/labi.js`, com dado real e fonte.

O modelo **nunca escreve a resposta nem número**: a saída dele é validada
contra a lista de ids, e qualquer outra coisa vira "não sei". Se a API estiver
fora do ar, o front entende a frase sozinho por palavras-chave
(`frontend/src/data/labiIntencao.js`). Se ninguém reconhecer a pergunta, o
Labi diz que não sabe responder com dado, em vez de chutar.

Profissionais reais respondendo ficam para as próximas versões (#32).

---

## 8. Ferramentas

| Camada | Stack |
|---|---|
| Ingestão | Python, pandas, DuckDB |
| Banco | PostgreSQL 16 (Docker) |
| API | NestJS 10, TypeScript 5.7, `pg`, Swagger |
| Front | React 18, Vite 5, React Router, lucide-react |
| Qualidade | SonarCloud |

DuckDB aparece na ingestão porque a RAIS não cabe na memória: ele processa
em disco sem precisar carregar tudo de uma vez.

---

## 9. Subir o projeto

**Banco:**
```bash
cd backend && docker compose up -d
```

**API:**
```bash
cd backend/api && npm install && npm run start:dev
```

**Front:**
```bash
cd frontend && npm install && npm run dev
```

O front sobe em `localhost:5173` e **não precisa da API** para funcionar,
porque ainda lê dados locais.

---

## 10. Onde cada frente trabalha

| Frente | Pasta | Issues |
|---|---|---|
| A — Ingestão | `backend/ingestao` | #6 |
| B — API de mercado | `backend/api` | #15, #19, #20 |
| C — Área do usuário | `backend/api` | #21 a #25 |
| D — Mentor de bolso | `backend/api` + `frontend` | #28, #29, #31, #32 |
| E — Plataforma | raiz, CI | #33, #34, #35 |

O mapa com os nomes está na issue #49.
