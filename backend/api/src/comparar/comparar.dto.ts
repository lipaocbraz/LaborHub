import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, IsOptional, Min } from 'class-validator';

const paraInt = () => Transform(({ value }) => (value === undefined ? value : Number(value)));

/** Aceita `?ocupacoes=317210,212405` e tambem `?ocupacoes=317210&ocupacoes=212405`. */
const paraListaDeInts = () =>
  Transform(({ value }) => {
    if (value === undefined) return value;
    const partes = Array.isArray(value) ? value : String(value).split(',');
    return partes.map((p) => String(p).trim()).filter(Boolean).map(Number);
  });

export class CompararQuery {
  @ApiProperty({
    description:
      'De 2 a 3 codigos CBO de 6 digitos, separados por virgula. ' +
      'Ex.: 317210,212405.',
    example: '317210,212405',
    type: String,
  })
  @paraListaDeInts()
  @IsArray()
  @ArrayMinSize(2, { message: 'informe pelo menos 2 ocupacoes para comparar' })
  @ArrayMaxSize(3, { message: 'compare no maximo 3 ocupacoes de uma vez' })
  @ArrayUnique({ message: 'as ocupacoes tem de ser diferentes' })
  @IsInt({ each: true, message: 'cada ocupacao tem de ser um codigo CBO (6 digitos)' })
  ocupacoes!: number[];

  @ApiProperty({
    description: 'Codigo IBGE do municipio, 7 digitos. Recife e 2611606.',
    example: 2611606,
  })
  @paraInt()
  @IsInt({ message: 'municipio tem de ser um numero (codigo IBGE, 7 digitos)' })
  municipio!: number;

  @ApiPropertyOptional({ description: 'Competencia AAAAMM. Sem isso, a mais recente.', example: '202609' })
  @IsOptional()
  competencia?: string;

  @ApiPropertyOptional({ description: 'Mesmo padrao do GET /ocupacoes. Ver issue #20.', default: 30 })
  @IsOptional()
  @paraInt()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;
}

export class PontoTendencia {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: 226 }) admissoes!: number;
  @ApiProperty({ example: 12 }) saldo!: number;
  @ApiProperty({ example: 3200, nullable: true }) salarioMediano!: number | null;
  @ApiProperty({ example: 226 }) amostra!: number;
}

export class FaixaNivel {
  @ApiProperty({ enum: ['estagiario', 'junior', 'pleno', 'senior'] }) nivel!: string;
  @ApiProperty({ example: 2023 }) ano!: number;
  @ApiProperty({ example: 2100 }) minimo!: number;
  @ApiProperty({ example: 2800 }) mediana!: number;
  @ApiProperty({ example: 3600 }) maximo!: number;
  @ApiProperty({ example: 150 }) amostra!: number;
}

export class Sinais {
  @ApiProperty({
    example: 0.92,
    nullable: true,
    description:
      'Desligamentos / admissoes no mes. Perto de 1 ou acima: a carreira ' +
      'troca muita gente (entra e sai). null quando nao houve admissao.',
  })
  rotatividade!: number | null;

  @ApiProperty({
    description:
      'Saldo somado da tendencia menor que zero: mais gente saiu do que ' +
      'entrou no periodo.',
  })
  encolhendo!: boolean;

  @ApiProperty({
    description:
      'A faixa e um valor so (piso de convencao). Na pratica, pouco ' +
      'espaco para negociar salario na entrada.',
  })
  salarioTravado!: boolean;
}

export class OcupacaoComparada {
  @ApiProperty({ example: 317210 }) codigoCbo!: number;
  @ApiProperty({ example: 'Analista de Desenvolvimento de Sistemas' }) nome!: string;

  @ApiProperty({
    description: 'false quando nao ha dado da ocupacao no municipio e competencia.',
  })
  temDados!: boolean;

  @ApiProperty({ example: 226 }) admissoes!: number;
  @ApiProperty({ example: 214 }) desligamentos!: number;
  @ApiProperty({ example: 12 }) saldo!: number;

  @ApiProperty({ example: { minimo: 2215, mediana: 3200, maximo: 6000, valorUnico: false } })
  faixaSalarial!: { minimo: number | null; mediana: number | null; maximo: number | null; valorUnico: boolean };

  @ApiProperty({ example: 226 }) amostra!: number;
  @ApiProperty({ description: 'amostra >= amostraMinima. Se false, a tela deve avisar.' })
  amostraSuficiente!: boolean;

  @ApiProperty({
    type: [PontoTendencia],
    description: 'Ate 12 meses terminando na competencia, so os meses carregados no banco.',
  })
  tendencia!: PontoTendencia[];

  @ApiProperty({
    type: [FaixaNivel],
    description:
      'Faixas por nivel (estagiario a senior), do ano mais recente da RAIS. ' +
      'Vazio ate as issues #12 e #13 carregarem fato_faixa_nivel.',
  })
  faixasPorNivel!: FaixaNivel[];

  @ApiProperty({
    nullable: true,
    description:
      'Grau de instrucao mais comum. Sempre null por enquanto: o agregado ' +
      'do CAGED ainda nao guarda instrucao. Precisa de mudanca na ingestao.',
  })
  grauInstrucaoMaisComum!: string | null;

  @ApiProperty({ type: Sinais, description: 'O "lado ruim" que o canvas promete mostrar.' })
  sinais!: Sinais;
}

export class Comparacao {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: { codigoIbge: 2611606, nome: 'Recife', uf: 'PE' } })
  municipio!: { codigoIbge: number; nome: string; uf: string };
  @ApiProperty({ example: 30 }) amostraMinima!: number;
  @ApiProperty({ type: [OcupacaoComparada] }) ocupacoes!: OcupacaoComparada[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}
