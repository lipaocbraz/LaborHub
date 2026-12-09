import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

const paraInt = () => Transform(({ value }) => (value === undefined ? value : Number(value)));

export class ListarOcupacoesQuery {
  @ApiProperty({
    description:
      'Codigo IBGE do municipio, com 7 digitos. Recife e 2611606. ' +
      'Atencao: o CAGED usa 6 digitos, mas a API sempre fala em IBGE.',
    example: 2611606,
  })
  @paraInt()
  @IsInt({ message: 'municipio tem de ser um numero (codigo IBGE, 7 digitos)' })
  municipio!: number;

  @ApiPropertyOptional({
    description: 'Competencia AAAAMM. Sem isso, usa a mais recente no banco.',
    example: '202609',
  })
  @IsOptional()
  competencia?: string;

  @ApiPropertyOptional({
    description:
      'Amostra minima para a ocupacao aparecer. Com pouca gente a mediana ' +
      'vira ruido: Engenheiro Civil em Recife deu R$ 10.302 com 73 registros. ' +
      'Ver issue #20.',
    default: 30,
  })
  @IsOptional()
  @paraInt()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;

  @ApiPropertyOptional({
    description:
      'Incluir ocupacoes com CBO desativado. Elas ainda aparecem nos ' +
      'microdados: "Faxineiro (Desativado em 2010)" teve 1.160 admissoes em ' +
      'Recife em set/2026. Por padrao ficam escondidas.',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  incluirDesativadas: boolean = false;

  @ApiPropertyOptional({ enum: ['admissoes', 'salario', 'saldo', 'nome'], default: 'admissoes' })
  @IsOptional()
  @IsIn(['admissoes', 'salario', 'saldo', 'nome'])
  ordenarPor: 'admissoes' | 'salario' | 'saldo' | 'nome' = 'admissoes';

  @ApiPropertyOptional({ default: 50, maximum: 200 })
  @IsOptional()
  @paraInt()
  @IsInt()
  @Min(1)
  @Max(200)
  limite: number = 50;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @paraInt()
  @IsInt()
  @Min(0)
  deslocamento: number = 0;
}

export class OcupacaoResumo {
  @ApiProperty({ example: 317210 }) codigoCbo!: number;
  @ApiProperty({ example: 'Analista de Desenvolvimento de Sistemas' }) nome!: string;
  @ApiProperty({ example: 'J', nullable: true }) secao!: string | null;
  @ApiProperty({ example: 226 }) admissoes!: number;
  @ApiProperty({ example: 12 }) saldo!: number;

  @ApiProperty({
    example: { minimo: 2215, mediana: 3200, maximo: 6000, valorUnico: false },
    description:
      'valorUnico=true quando minimo, mediana e maximo sao iguais. Acontece ' +
      'em 11% das ocupacoes, por piso de convencao coletiva: Servente de ' +
      'Obras em Recife teve 1.704 admissoes, todas a R$ 1.810,60. A tela ' +
      'precisa tratar esse caso, senao mostra uma "faixa" sem faixa.',
  })
  faixaSalarial!: {
    minimo: number | null;
    mediana: number | null;
    maximo: number | null;
    valorUnico: boolean;
  };

  @ApiProperty({
    example: 226,
    description:
      'Quantas admissoes com salario valido sustentam esses numeros. ' +
      'A API expoe isso SEMPRE: o produto promete honestidade, entao a tela ' +
      'tem de poder avisar quando o dado vem de pouca gente.',
  })
  amostra!: number;
}

export class ListaOcupacoes {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: { codigoIbge: 2611606, nome: 'Recife', uf: 'PE' } })
  municipio!: { codigoIbge: number; nome: string; uf: string };
  @ApiProperty({ example: 112 }) total!: number;
  @ApiProperty({ type: [OcupacaoResumo] }) ocupacoes!: OcupacaoResumo[];
  @ApiProperty({
    example: {
      fonte: 'Novo CAGED (Ministerio do Trabalho e Emprego)',
      amostraMinima: 30,
      observacao: 'Cobre apenas emprego formal com carteira assinada.',
    },
    description:
      'Metadado que a tela deve exibir. CAGED e RAIS nao enxergam PJ nem ' +
      'informal, e para carreiras como design e desenvolvimento isso ' +
      'subestima o mercado real. Ver issue #27.',
  })
  metodologia!: Record<string, unknown>;
}
