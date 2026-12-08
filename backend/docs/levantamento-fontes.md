# Levantamento de fontes de dados — LaborHub

**Equipe 05 · Projetos 4 · Novembro de 2026**

Este documento responde à pergunta: *os dados que a gente promete no produto existem,
dá para acessar, e dá para cruzar por cidade e por profissão?*

Todas as fontes abaixo foram **baixadas e abertas de verdade**, não só pesquisadas.
O que não deu para testar está marcado como tal.

---

## Resumo em uma página

| Fonte | Testada | Serve pra | Veredito |
|---|---|---|---|
| **Novo CAGED** (MTE) | ✅ sim | Vagas abertas, contratação, salário de entrada, por município e ocupação | **É a fonte principal** |
| **Dicionários CAGED** (xlsx) | ✅ sim | Traduzir código em nome (2.778 ocupações, 5.659 municípios) | **Resolve a tradução inteira** |
| **IBGE Localidades** (API) | ✅ sim | Lista de municípios e regiões | Funciona, é API de verdade |
| **RAIS** (MTE) | ⚠️ parcial | Salário de **quem já está empregado** (melhor que CAGED pra isso) | Viável, mas é pesado |
| **Censo da Educação Superior** (INEP) | ❌ não | Evasão e número de formados | Não respondeu aos testes |
| **Brasscom, ManpowerGroup, Robert Half** | — | Citação em documento | **Não são dado consumível, são PDF** |
| **Gupy, Catho, Vagas.com** | ✅ sim | Vagas abertas reais | **Fora. Bloqueado por robots.txt** |

### As três conclusões que mudam o projeto

**1. Não existe API. É tudo download de arquivo grande.**
Nenhuma das fontes principais tem "pede e recebe". São arquivos compactados que a gente
baixa, extrai, limpa e guarda. Isso significa que o backend **não é um serviço que consulta
APIs dos outros**. É um pipeline de ingestão mais um banco de dados nosso, com a API sendo
escrita por nós por cima disso.

**2. A promessa de recorte regional se sustenta.**
Testamos Recife. Em um único mês existem **945 ocupações distintas**, e 329 delas têm
amostra suficiente para calcular mediana salarial. Esse era o maior risco do projeto e ele
não se confirmou.

**3. Raspar portal de vagas está fora.**
O `robots.txt` do Vagas.com proíbe explicitamente `/api/` e `/mapa-de-carreiras/cargo/`.
A Catho bloqueia acesso direto. Se o produto precisar de vagas abertas em tempo real, isso
tem que vir de parceria ou de outra fonte, não de scraping.

---

## 1. Novo CAGED — a fonte principal

**Onde:** `ftp://ftp.mtps.gov.br/pdet/microdados/NOVO CAGED/`
**Formato:** um arquivo `.7z` por mês, contendo um `.txt` separado por `;`
**Cobertura testada:** 2020 até setembro de 2026 (atualização mensal, defasagem de ~2 meses)

### O que tem dentro

Arquivo testado: `CAGEDMOV202609.7z`

| | |
|---|---|
| Tamanho compactado | 48 MB |
| Tamanho aberto | **433 MB** |
| Linhas | **4.307.569** (um mês, Brasil inteiro) |
| Tempo de download | 30 segundos |
| Tempo de leitura em pandas | 6 segundos, 207 MB de RAM |
| Encoding | **UTF-8** (atenção: a documentação sugere latin-1, mas o arquivo é UTF-8) |
| Decimal | vírgula, não ponto |

### Colunas que interessam

```
competênciamov ; região ; uf ; município ; seção ; subclasse ; saldomovimentação ;
cbo2002ocupação ; categoria ; graudeinstrução ; idade ; horascontratuais ; raçacor ;
sexo ; tipoempregador ; tipoestabelecimento ; tipomovimentação ; tipodedeficiência ;
indtrabintermitente ; indtrabparcial ; salário ; tamestabjan ; indicadoraprendiz ;
origemdainformação ; competênciadec ; indicadordeforadoprazo ; unidadesaláriocódigo ;
valorsaláriofixo
```

As quatro que sustentam o produto inteiro:

- `município` — onde (código IBGE)
- `cbo2002ocupação` — qual profissão
- `salário` — quanto paga
- `saldomovimentação` — `+1` é contratação, `-1` é demissão. Somando, dá o saldo de vagas.

### Qualidade dos dados

Só a coluna `idade` tem falhas, e são **0,12%**. O resto veio completo. É um dado limpo.

### ⚠️ Armadilha: o código do município tem 6 dígitos, não 7

O IBGE usa 7 dígitos (Recife = `2611606`). O CAGED usa 6, sem o dígito verificador
(Recife = `261160`). Cruzar os dois sem cortar o último dígito retorna **zero linhas**, sem
erro nenhum. Perdemos tempo nisso. Está resolvido no script `scripts/baixar_caged.py`.

### ⚠️ O salário do CAGED é salário de entrada

O CAGED registra movimentação, então o salário é o **da contratação**, não o de quem já está
na carreira há anos. Para "quanto ganha um analista de dados em Recife" isso subestima.
Quem responde melhor essa pergunta é a RAIS. O CAGED responde melhor "tem vaga?" e "está
crescendo?".

---

## 2. Os dicionários — o achado que economiza semanas

**Onde:** `ftp://ftp.mtps.gov.br/pdet/microdados/NOVO CAGED/Layout Não-identificado Novo Caged Movimentação.xlsx`
**Tamanho:** 288 KB

Esse arquivo sozinho traduz todos os códigos do CAGED para nome legível:

| Aba | Registros |
|---|---|
| `cbo2002ocupação` | **2.778 ocupações** |
| `município` | **5.659 municípios** |
| `subclasse` | 1.357 atividades econômicas (CNAE) |
| `seção` | 22 setores |
| `graudeinstrução`, `sexo`, `raçacor`, `tamestabjan`, etc. | dicionários pequenos |

Não precisamos raspar o site da CBO nem montar tabela na mão. Baixa esse xlsx, versiona
no repositório, e está resolvido.

**⚠️ Atenção:** existem códigos CBO desativados ainda em uso nos dados. Apareceu
"Faxineiro (Desativado em 2010)" com 2.092 registros em Recife em setembro de 2026.
Precisa de uma regra de limpeza para não mostrar isso ao usuário.

### ⚠️ Armadilha: o FTP guarda nome de arquivo em latin-1

O nome tem acento e o servidor não usa UTF-8. Para baixar via URL é preciso codificar
`ã` como `%E3` e `ç` como `%E7`. Com `%C3%A3` (UTF-8) o download falha.

---

## 3. IBGE Localidades — a única API de verdade

**Onde:** `https://servicodados.ibge.gov.br/api/v1/localidades/estados/26/municipios`
**Testado:** retornou **185 municípios de Pernambuco** em 0,46s, 82 KB de JSON.

É pública, rápida, sem chave de acesso e sem limite aparente. Serve para montar a dimensão
geográfica (município, microrregião, mesorregião, UF) e para a busca por cidade na interface.

---

## 4. RAIS — viável, mas pesada

**Onde:** `ftp://ftp.mtps.gov.br/pdet/microdados/RAIS/`
**Cobertura:** 1985 até **2025**

A RAIS é o retrato de **todo mundo que estava empregado** em 31 de dezembro. Para salário
por profissão ela é melhor que o CAGED, porque pega quem já está na carreira, não só quem
acabou de entrar.

O problema é o tamanho. Os arquivos são separados por região:

| Arquivo (2025) | Tamanho compactado |
|---|---|
| `RAIS_VINC_PUB_NORDESTE.7z` | **640 MB** |
| `RAIS_VINC_PUB_SP.7z`, `SUL`, `MG_ES_RJ`, etc. | não medidos |

640 MB compactado deve dar algo entre 6 e 8 GB aberto, só do Nordeste. **Não dá para
processar isso com pandas carregando tudo na memória.** Precisa de leitura em pedaços
(chunks) ou de uma ferramenta que trabalhe em disco, tipo DuckDB.

**Recomendação:** começar só pelo Nordeste, que é o nosso recorte declarado no canvas.
Deixar o Brasil inteiro para depois.

**Status: não foi baixada e aberta nesta rodada**, só confirmamos que existe e medimos o
tamanho. Precisa de um teste próprio, que virou uma issue no backlog.

---

## 5. Censo da Educação Superior (INEP) — não respondeu

Tentamos `https://download.inep.gov.br/microdados/microdados_censo_da_educacao_superior_2023.zip`
e a conexão não completou (HTTP 000) nas duas tentativas, em 2023 e 2024.

Pode ser bloqueio ao ambiente de onde testamos, pode ser mudança de endereço. **Precisa de
um teste manual, pelo navegador.** Virou issue no backlog.

Vale lembrar que essa fonte dá **evasão e número de formados**, que é o argumento do SR#1,
mas não dá salário nem vaga. É importante para o discurso do projeto e secundária para o
funcionamento do produto.

---

## 6. Brasscom, ManpowerGroup, Robert Half — não são fonte de dados

Isso precisa ficar claro porque aparece nos nossos documentos como se fosse.

São **relatórios em PDF**, publicados uma vez por ano, sem dado estruturado por trás.
Servem para citar na justificativa do projeto e no pitch. Não servem para alimentar o
produto. Ninguém vai conseguir "integrar com a Brasscom".

---

## 7. Portais de vaga — fora

| Portal | Resultado do teste |
|---|---|
| Vagas.com | `robots.txt` proíbe `/api/`, `/mapa-de-carreiras/cargo/`, `/vagas/pesquisas` |
| Catho | `api.catho.com.br` retorna **403** |
| Gupy | Tem portal de desenvolvedor, mas é para clientes empresariais, não dado aberto |

Raspar contra o `robots.txt` é violação de termos de uso e expõe o projeto. **Recomendação:
tirar "vagas compatíveis em tempo real" do escopo do MVP** e usar o saldo de contratações do
CAGED como proxy de "onde está contratando".

---

## Prova de que funciona

Saída real do script, dados de setembro de 2026, Recife:

```
QUANTO SE GANHA EM RECIFE — set/2026 (CAGED, 170 ocupações com n>=30)

OCUPAÇÃO                                           n      MEDIANA    SALDO
Engenheiro Civil                                  73   R$ 10,302.00      -11
Programador de Sistemas de Informacao             49   R$  4,500.00       +7
Analista de Redes e de Comunicacao de Dados       30   R$  4,250.00       +2
Analista de Desenvolvimento de Sistemas          333   R$  3,827.20     +119
Administrador                                    224   R$  3,716.25       +8
...
Servente de Obras                               2997   R$  1,810.60     +415
Assistente Administrativo                       2147   R$  1,832.00      -91
Vendedor de Comercio Varejista                  2114   R$  1,774.75      +50
```

É literalmente a tela do protótipo, com dado real.

### Cobertura por quantidade de amostra

| Amostra mínima | Recife (cidade) | RM do Recife |
|---|---|---|
| ≥ 5 registros | 482 ocupações (98% das movimentações) | 638 ocupações (99%) |
| ≥ 10 registros | 329 ocupações (95%) | 469 ocupações (97%) |
| ≥ 30 registros | 170 ocupações (89%) | 244 ocupações (92%) |
| ≥ 100 registros | 73 ocupações (76%) | 110 ocupações (82%) |

**Como ler isso:** com um único mês já dá para mostrar 170 profissões em Recife com
estatística decente. **Acumulando 12 meses, a cobertura sobe muito.** A regra de corte
(quantos registros são necessários para exibir um número) é uma decisão de produto que
precisa ser tomada, e sugerimos n ≥ 30 como ponto de partida.

---

## Recomendação de arquitetura

A conclusão de que não existe API muda o desenho. A proposta é esta:

```
  FTP do MTE  ──┐
  API do IBGE ──┼──► [ 1. INGESTÃO ]  baixa .7z, extrai, valida
  INEP        ──┘          │
                           ▼
                   [ 2. TRANSFORMAÇÃO ]  limpa, corrige município 6/7 dígitos,
                           │              junta dicionários, agrega por
                           │              município × ocupação × mês
                           ▼
                   [ 3. BANCO ]  PostgreSQL com tabelas já agregadas
                           │
                           ▼
                   [ 4. API REST ]  é o que o front consome
                           │
                           ▼
                      Front (Figma → código)
```

**Por que agregar antes de guardar:** ninguém precisa dos 4,3 milhões de linhas por mês em
produção. O que a tela mostra é "mediana salarial e saldo de vagas por município e
ocupação". Isso agregado cabe em poucos megabytes e responde instantaneamente. O dado bruto
fica só no processo de ingestão.

**Stack sugerida** (aberta a discussão):

| Camada | Sugestão | Por quê |
|---|---|---|
| Ingestão | Python + `py7zr` + `pandas` | já testado e funcionando neste levantamento |
| Dado pesado (RAIS) | DuckDB | processa arquivo maior que a RAM, sem subir servidor |
| Banco | PostgreSQL | padrão, gratuito, todo mundo conhece |
| API | A definir com a equipe | FastAPI (Python, reaproveita a ingestão) ou NestJS (Node) |
| Agendamento | Começar com script manual | CAGED sai 1x por mês. Não precisa de Airflow |

**Observação importante:** a sugestão de FastAPI é porque a ingestão já é em Python e
evitaria manter duas linguagens. Mas isso depende do que a equipe sabe programar, e essa
decisão é do grupo, não deste documento.

---

## O que este levantamento NÃO cobriu

Para ser honesto sobre os limites:

1. **A RAIS não foi aberta**, só medida.
2. **O INEP não respondeu** e precisa de teste manual.
3. **Nada sobre a rede de profissionais.** Este levantamento é todo sobre dados públicos.
   A rede (cadastro, verificação, mensagem, moderação) é a outra metade do backend e não
   usa nenhuma dessas fontes. Está no backlog como épico separado.
4. **Nada sobre infraestrutura de verdade** (onde hospedar, quanto custa, CI/CD). Se era
   isso que se queria dizer com "infra", é outro levantamento.

---

## Como reproduzir

```bash
pip install py7zr pandas openpyxl
python scripts/baixar_caged.py --ano 2026 --mes 09 --municipio 261160
```

O script baixa, extrai, junta os dicionários e imprime a tabela de ocupações do município
escolhido.
