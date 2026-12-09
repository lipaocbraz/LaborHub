import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Matches } from 'class-validator';

const paraInt = () => Transform(({ value }) => (value === undefined ? value : Number(value)));

export class CompararQuery {
  @ApiProperty({ description: 'Codigo IBGE, 7 digitos. Recife = 2611606.', example: 2611606 })
  @paraInt()
  @IsInt({ message: 'municipio tem de ser um numero (codigo IBGE, 7 digitos)' })
  municipio!: number;

  @ApiProperty({ description: 'CBO da primeira carreira', example: 317210 })
  @paraInt()
  @IsInt({ message: 'a tem de ser um codigo CBO numerico' })
  a!: number;

  @ApiProperty({ description: 'CBO da segunda carreira', example: 212405 })
  @paraInt()
  @IsInt({ message: 'b tem de ser um codigo CBO numerico' })
  b!: number;

  @ApiPropertyOptional({ description: 'Competencia AAAAMM. Sem isso, usa a mais recente.', example: '202609' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'competencia tem de ser AAAAMM, ex: 202609' })
  competencia?: string;
}

export class LadoComparacao {
  @ApiProperty({ example: 317210 }) codigoCbo!: number;
  @ApiProperty({ example: 'Analista de Desenvolvimento de Sistemas' }) nome!: string;
  @ApiProperty({
    description: 'false quando a ocupacao nao tem nenhuma linha nesse municipio e mes. A tela deve dizer "sem dado", nunca 0.',
  })
  temDado!: boolean;
  @ApiProperty({ nullable: true }) admissoes!: number | null;
  @ApiProperty({ nullable: true }) saldo!: number | null;
  @ApiProperty({ nullable: true }) amostra!: number | null;
  @ApiProperty({
    example: { minimo: 2215, mediana: 3200, maximo: 6000, valorUnico: false },
    nullable: true,
  })
  faixaSalarial!: { minimo: number | null; mediana: number | null; maximo: number | null; valorUnico: boolean } | null;
  @ApiProperty({
    description: 'true quando a amostra e menor que 30. A mediana existe, mas e fragil; mostre o aviso.',
  })
  amostraPequena!: boolean;
}

export class CompararResposta {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: { codigoIbge: 2611606, nome: 'Recife', uf: 'PE' } })
  municipio!: { codigoIbge: number; nome: string; uf: string };
  @ApiProperty({ type: LadoComparacao }) a!: LadoComparacao;
  @ApiProperty({ type: LadoComparacao }) b!: LadoComparacao;
  @ApiProperty({
    nullable: true,
    description:
      'Quanto a mediana de A e maior (+) ou menor (-) que a de B, em %, calculada ' +
      'com as duas medianas reais. null se faltar dado de um dos lados.',
    example: -24.1,
  })
  diferencaMedianaPercentual!: number | null;
  @ApiProperty() metodologia!: Record<string, unknown>;
}
