# Ingestão de dados públicos

Transforma os microdados do governo em tabelas agregadas no Postgres.

**Este programa não é a API.** Ele roda uma vez por mês, offline, e grava no
banco. A API lê o banco e nunca fala com o governo. Se o FTP do Ministério
cair, a API continua respondendo.

```
FTP do Ministério  ──>  esta ingestão  ──>  Postgres  <──  API (NestJS)
```

## Rodando

```bash
cd backend/ingestao
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

# 1. baixa o layout e extrai os dicionários de código (uma vez só)
laborhub-ingestao dicionarios

# 2. baixa e agrega uma competência, imprimindo a tabela de Recife
laborhub-ingestao caged --de 202609 --municipio 2611606

# 3. série histórica, gravando um CSV por mês
laborhub-ingestao caged --de 202601 --ate 202612 --saida ./saida
```

Os downloads ficam em `.cache/` e não entram no Git: um mês tem 48 MB
compactado e 453 MB em texto.

## Testes

```bash
pytest
```

15 testes, rodam em menos de 1 segundo. Usam dado sintético de propósito, para
não depender dos 450 MB do CAGED.

## Quatro armadilhas, todas já resolvidas no código

Cada uma destas custou horas. Estão documentadas no código e cobertas por
teste, para ninguém tropeçar de novo.

**1. Código de município: 6 dígitos no CAGED, 7 no IBGE.**
Recife é `2611606` no IBGE e `261160` no CAGED. Cruzar sem converter devolve
zero linhas **sem erro nenhum** — parece que a cidade não tem dado.
Ver `transformar.ibge_para_caged`.

**2. O FTP guarda nome de arquivo em latin-1.**
Uma URL montada em UTF-8 falha. `ã` tem de ser `%E3` e `ç` tem de ser `%E7`.
Ver `config.LAYOUT_CAGED`.

**3. São três arquivos por mês, não um.**
O saldo correto é `MOV + FOR − EXC`:

| | |
|---|---|
| `MOV` | movimentações declaradas no prazo |
| `FOR` | declaradas fora do prazo |
| `EXC` | exclusões, registros cancelados |

Usar só o `MOV` **superestima o saldo nacional em 6,4%** (121.305 contra
113.579 em set/2026). O `EXC` tem 30 colunas e não 28: tem
`competênciaexc` e `indicadordeexclusão` a mais. O `FOR` é idêntico ao `MOV`.

**4. O arquivo é UTF-8, não latin-1.**
Apesar de o FTP usar latin-1 nos nomes. Medido com `file` e inspeção de bytes.

## O que o agregado contém

Uma linha por **município × ocupação × mês**. Nunca guardamos registro
individual: 4,3 milhões de linhas por mês não servem para nada em produção.
Agregado, um mês inteiro do Brasil dá 424 mil linhas e 37 MB.

Decisões de cálculo que afetam o que a tela mostra:

- **Só admissões entram na mediana salarial.** O salário de um desligamento é
  o que a pessoa ganhava ao *sair*, que não responde "quanto pagam para entrar
  nesta carreira".
- **Salário zero ou negativo não entra.** É registro sem informação, não um
  salário real. A movimentação continua sendo contada.
- **`amostra` é o número de admissões com salário válido.** A API deve expor
  isso sempre: o produto promete honestidade, então o usuário precisa saber
  quando o número vem de pouca gente.

## Dois achados que o Design precisa saber

**Para 11% das ocupações a "faixa salarial" é um valor único.** Servente de
Obras em Recife: 1.704 admissões, **todas** a R$ 1.810,60. Vigilante: 522
admissões, todas a R$ 1.818,42. É piso de convenção coletiva. A tela de
Salários mostra uma faixa com mínimo e máximo, e em 1 de cada 9 ocupações não
existe faixa. Em 26% delas a amplitude é menor que 5% da mediana.

Quem tem faixa larga de verdade são as ocupações qualificadas: Analista de
Desenvolvimento de Sistemas vai de R$ 2.215 a R$ 6.000.

**O número do Figma está certo, a conta é que não.** O Figma diz
"Recife R$ 3.200 / Brasil R$ 3.720, −14%". Analista de Desenvolvimento de
Sistemas em Recife é **exatamente R$ 3.200** nos dados reais. Mas a mediana
nacional é R$ 4.209, então a diferença real é **−24%**, não −14%.

## Cobertura medida: Recife, set/2026

1.365 ocupações distintas, 22.634 admissões, saldo +3.186.

| Amostra mínima | Ocupações | Cobertura das admissões |
|---|---|---|
| ≥ 5 | 371 | 95,0% |
| ≥ 10 | 244 | 91,4% |
| ≥ 30 | 112 | 81,0% |
| ≥ 100 | 43 | 64,7% |

A escolha do corte é decisão de produto, não técnica. Ver issue #20.

## Sujeira nos dados

- **71 ocupações desativadas** no dicionário (de 2.778) continuam aparecendo
  nos microdados. A maior em Recife é "Faxineiro (Desativado em 2010)", com
  1.160 admissões num mês. Ver issue #14.
- **10 códigos CBO não constam no dicionário oficial** (24 admissões, 0,11%).
  Irrelevante no volume, mas o código não pode quebrar por causa deles.

## Estrutura

```
laborhub_ingestao/
├── config.py          URLs, encodings, constantes. Sem lógica.
├── fontes/caged.py    baixa e descompacta. Só põe arquivo em disco.
├── dicionarios.py     extrai os CSVs de código do xlsx de layout
├── transformar.py     lê em lotes e agrega. Testável sem rede e sem banco.
└── cli.py             linha de comando
```

As camadas são separadas de propósito: `transformar.py` não sabe o que é FTP
nem o que é Postgres, então dá para testá-lo com 15 testes que rodam em 0,4s.

## O que ainda falta (issues abertas)

| Issue | O quê |
|---|---|
| #10 | carga no Postgres, idempotente |
| #11 | série de 12 meses (hoje a CLI já aceita intervalo, falta testar o volume) |
| #12 | abrir a RAIS do Nordeste (640 MB compactados, ~7 GB) com DuckDB |
| #13 | derivar as faixas por nível a partir do `TEMP EMPR` da RAIS |
| #14 | decidir o que fazer com os CBOs desativados |
| — | tabela `dim_municipio` com o código IBGE de 7 dígitos (vem da API do IBGE) |

## Fontes

| Fonte | Onde |
|---|---|
| Novo CAGED | `ftp://ftp.mtps.gov.br/pdet/microdados/NOVO CAGED/` |
| RAIS | `ftp://ftp.mtps.gov.br/pdet/microdados/RAIS/` |
| Layout e dicionários | o xlsx na raiz da pasta do CAGED |
| IBGE Localidades | `https://servicodados.ibge.gov.br/api/v1/localidades/` |

O levantamento completo, com o que cada fonte entrega e o que foi descartado,
está em `backend/docs/levantamento-fontes.md`.

## Carga no Postgres

```bash
cd backend && docker compose up -d postgres     # sobe o banco e aplica o schema
cd ingestao
laborhub-ingestao dicionarios --carregar        # dimensoes (uma vez)
laborhub-ingestao caged --de 202609 --carregar  # o fato
```

**A carga é idempotente.** Rodar a mesma competência duas vezes não duplica
nada e não dá erro. Verificado: 423.202 linhas antes e depois da segunda
execução. Importa porque a ingestão vai rodar em cron e pode ser disparada de
novo depois de falhar no meio.

A técnica é `COPY` para uma tabela temporária e depois
`INSERT ... ON CONFLICT DO UPDATE`. Mais rápido que linha por linha e não
precisa de extensão nenhuma no banco.

### Medido com set/2026 carregado

| | |
|---|---|
| Linhas em `fato_mercado_mensal` | 423.202 |
| Municípios | 5.490 |
| Ocupações | 2.460 |
| Tamanho no Postgres (com índices) | **137 MB por mês** |
| Consulta da tela de Salários | **2,97 ms** |

**Aviso para a issue #34 (hospedagem):** 137 MB por mês significa ~1,6 GB
para 12 meses. O plano gratuito do Render dá 1 GB de Postgres. Ou se escolhe
outro plano, ou se guarda menos meses, ou se filtra municípios.

### Linhas descartadas na carga, e por quê

A carga descarta o que a chave estrangeira recusaria, e **sempre conta e
reporta** — nunca em silêncio.

| Motivo | Linhas | Admissões |
|---|---|---|
| Município `999999` ("não identificado" do próprio governo) | 186 | 567 (0,025%) |
| CBO fora do dicionário oficial | 1.042 | — |

O `999999` é sentinela do governo, não erro nosso: descartar é o certo.

## Apelidos: o nome que a pessoa usa vs. o nome do governo

A CBO é a classificação oficial de ocupações. Ela chama **"desenvolvedor
front-end"** de **"Programador de Internet"**. Quem digita o nome de hoje não
encontra nada.

`dicionarios/apelidos.csv` resolve isso: 57 apelidos para 26 CBOs, versionado
no Git e **validado por teste** contra o dicionário oficial.

Cada linha é marcada:

| `exato` | Significa | Exemplo |
|---|---|---|
| `sim` | mesma profissão, outro nome | "Dev" → Analista de Desenvolvimento de Sistemas |
| `nao` | o mais próximo que existe, **mas é outra coisa** | "Cientista de Dados" → Administrador de Banco de Dados |

**A distinção não é detalhe.** Um aproximado tem de avisar o usuário, ou o
produto mente: ciência de dados não é administração de banco, e o salário de
um não responde pelo outro. A API devolve `correspondenciaExata: false` e a
tela precisa mostrar isso.

### O que de fato não existe na CBO

UX, UI, DevOps, SRE, Cientista de Dados, Engenheiro de Dados, Analista de BI.

### O que existe e surpreende

A CBO **foi atualizada**, só não na parte de tecnologia:

| Código | Ocupação |
|---|---|
| `253405` | Analista de Mídias Sociais |
| `253410` | Influenciador Digital |
| `142135` | Oficial de Proteção de Dados Pessoais (DPO) |
| `212320` | Administrador em Segurança da Informação |
| `212430` | Analista de Testes de Tecnologia da Informação |

### Um erro que o teste agora impede

A primeira versão desta tabela foi escrita de memória e **7 dos 15 códigos
estavam errados** — um deles mandava "Analista de Segurança da Informação"
para **"Gerente Comercial"**. O código agora levanta erro se qualquer apelido
apontar para CBO inexistente ou desativado, e há teste para isso.

### Isso também é conteúdo de produto

O feedback da validação pediu uma tela de **"profissões em transformação"**.
Dizer "o governo ainda chama isso de Programador de Internet" é exatamente o
tipo de informação que ninguém conta.

## Atenção: o arquivo FOR traz meses antigos

O `competênciamov` das declarações fora do prazo aponta para o mês em que a
movimentação **realmente aconteceu**. Medido no arquivo de 202609: aparecem
**73 competências diferentes**, a mais antiga de março de 2020.

Sem filtro, o agregado de "setembro de 2026" gravava linha em 72 outros meses,
cada um contendo **só os atrasados**. A competência 202508 ficava com 65 linhas
e saldo negativo, parecendo um mês inteiro de demissão.

`processar_competencia(arquivos, competencia="202609")` guarda apenas o mês
pedido. O custo é conhecido e documentado: os atrasados de meses anteriores
são descartados, então meses passados ficam levemente subestimados. Para
corrigir, reprocesse um intervalo — os arquivos FOR das competências seguintes
trazem os atrasados. Fica para a issue #11.
