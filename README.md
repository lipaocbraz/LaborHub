# LaborHub

Um hub de carreira para quem está entrando no mercado de trabalho, construído
sobre dados públicos oficiais do Ministério do Trabalho e Emprego.

> **A gente não inventa número.** Todo dado vem de registro oficial, e quando
> não temos dado, a tela diz que não temos.

Projeto da disciplina de Projetos 4 — CESAR School, Equipe 5.

---

## O que tem no banco hoje

```
4.561.366   linhas de mercado mensal
26.167.839  admissões
12 meses    nov/2025 a out/2026
5.571       municípios
2.778       ocupações CBO
```

Fontes: **Novo CAGED** (movimento do mercado), **RAIS** (faixas salariais) e
**IBGE** (hierarquia geográfica). Ocupações pela **CBO 2002**, setores pela
**CNAE**.

---

## Subir o projeto

```bash
# banco
cd backend && docker compose up -d

# API            -> localhost:3001/api (Swagger)
cd backend/api && npm install && npm run start:dev

# front          -> localhost:5173
cd frontend && npm install && npm run dev
```

O front **não precisa da API** para rodar: ele ainda lê dados locais.

---

## Como está organizado

```
backend/ingestao/   Python: baixa, limpa e agrega os dados do governo
backend/api/        NestJS: expõe o dado via REST, documentado com Swagger
backend/sql/        migrações do banco
frontend/           React + Vite: 8 telas
```

---

## Documentação

| Arquivo | Para quê |
|---|---|
| **[ARQUITETURA.md](ARQUITETURA.md)** | como tudo funciona: dados, banco, API, front, ferramentas |
| **[COMO-TRABALHAR.md](COMO-TRABALHAR.md)** | regras do projeto, fluxo de PR, como usar o Claude Code |

**Entrando agora no projeto?** Leia o COMO-TRABALHAR.md primeiro. São cinco
minutos e evitam retrabalho.

A divisão das frentes entre a equipe está na
[issue #49](https://github.com/lipaocbraz/LaborHub/issues/49).

---

## Duas coisas importantes

**A tela de Salários já consome a API** (`/api/salarios/faixas`), e cai na
cópia local se a API não responder — dizendo na tela qual das duas está
mostrando. As outras telas ainda leem só `frontend/src/data/mock.js`.

**CAGED e RAIS são bases não-identificadas.** Nenhuma das 28 e 62 colunas
traz nome ou CNPJ de empregador, então não dá para listar empresas reais nem
vagas abertas a partir delas. A tela de Empresas usa exemplos, e isso está
escrito na própria tela.
