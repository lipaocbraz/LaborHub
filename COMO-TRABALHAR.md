# Como trabalhar neste projeto

Leia antes de escrever a primeira linha. São cinco minutos e evitam retrabalho.

## A regra que vale mais que todas

**A gente não inventa número.**

Todo dado na tela vem de registro oficial do Ministério do Trabalho (Novo
CAGED e RAIS). Quando não temos dado, a tela **diz** que não temos, em vez de
mostrar um número que parece bom.

Isso não é preciosismo. Já encontramos e corrigimos quatro números inventados
que estavam no ar:

| Dizia | Era verdade |
|---|---|
| "120 empresas encontradas" | 5 |
| "18 candidatos por vaga de entrada" | sem fonte nenhuma |
| "41% das vagas são PJ ou informais" | sem fonte nenhuma |
| "Remoto (20), Híbrido (16), Presencial (13)" | 1, 1 e 1 |

Em todos os casos a própria tela se desmentia: dizia 120 e listava 5 logo
abaixo. É o tipo de erro que o professor acha em dez segundos.

**Se você não tem a fonte, não escreve o número.** Escreve que não tem.

## O fluxo de trabalho

1. Pegue a sua issue (o mapa das frentes está na #49)
2. Crie uma branch a partir da `main`:
   ```
   git checkout main && git pull
   git checkout -b frente-c/modelar-usuario
   ```
3. Trabalhe, commite em passos pequenos
4. Abra o PR e **escreva no corpo o que você testou**, não só o que fez
5. Peça revisão de alguém da equipe

Nomes de branch que usamos: `frente-c/...`, `fix/...`, `feat/...`.

**Nunca commite direto na `main`.**

## Como usar o Claude Code sem se enrolar

O Claude ajuda muito e erra com confiança. As três coisas que mais mudam o
resultado:

### 1. Dê contexto antes de pedir

Ruim:

> faz a tela de perfil

Bom:

> Preciso da tela de perfil da issue #24. O backend é NestJS, está em
> `backend/api`. Olha como a Frente B fez os controllers antes de começar,
> quero seguir o mesmo padrão.

A diferença é enorme. Ele não adivinha o que você já sabe.

### 2. Exija que ele teste, e não aceite "deve funcionar"

Peça sempre:

> roda e me mostra a saída

Se ele disser que algo funciona sem ter rodado, **peça para rodar.** Um
"implementei e deve estar funcionando" não vale nada; o código que ele
escreveu pode nem compilar.

Vale o mesmo para número: se ele disser "temos cerca de 2 mil registros",
peça a consulta que produziu esse 2 mil.

### 3. Desconfie quando ele concordar rápido demais

Se você disser "acho que o bug é no filtro" e ele responder "exato, é no
filtro!" sem investigar, provavelmente ele está concordando por concordar.
Peça: *"me mostra onde no código isso acontece"*.

### Coisas que valem pedir

- `explica esse arquivo pra mim` — antes de mexer em código que não é seu
- `o que esse PR faz?` — para revisar o PR de outra pessoa
- `isso pode quebrar alguma outra tela?` — antes de abrir o PR
- `escreve um teste que falha com esse bug` — antes de corrigir

### Coisas que NÃO valem

- Deixar ele commitar sem você ler o que mudou
- Aceitar número que ele produziu sem ver de onde veio
- Pedir "arruma tudo" — peça uma coisa de cada vez

## O que já está pronto

- **Banco:** PostgreSQL 16, 4,5 milhões de linhas, 12 meses (nov/2025 a
  out/2026), 5.571 municípios, 2.778 ocupações CBO
- **Ingestão:** Python, baixa e agrega CAGED e RAIS
- **Front:** React + Vite, 7 telas, lendo dados locais
- **Labi:** a coruja do Braz, voando, com conversa de respostas fixas

## O que ainda não está

**O front não está ligado no banco.** Ele lê um arquivo local
(`frontend/src/data/mock.js`), e os números de lá foram tirados do banco e
passados na mão. Ligar os dois é trabalho das Frentes B e C.

Se alguém perguntar, é isso que a gente responde. Não dizemos que está
conectado.

## Uma limitação que você precisa conhecer

CAGED e RAIS são bases **não-identificadas**. São 28 e 62 colunas, e nenhuma
traz nome ou CNPJ de empregador.

Ou seja: **não dá para listar empresas reais nem vagas abertas a partir
delas.** A tela de Empresas hoje usa exemplos, e isso está escrito na tela.
Se a sua frente precisar disso, fale com o grupo antes — vamos precisar de
outra fonte.

## Dúvida?

Pergunte no grupo. Perder uma hora travado sozinho é pior do que perguntar.
