import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const paraNum = () => Transform(({ value }) => (value === undefined ? value : Number(value)));
const paraUf = () => Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value));

export class SetoresQuery {
  @ApiPropertyOptional({ description: 'Sigla da UF. Sem isso, o Brasil inteiro.', example: 'PE' })
  @IsOptional()
  @paraUf()
  @Matches(/^[A-Z]{2}$/, { message: 'uf tem de ser a sigla, ex: PE' })
  uf?: string;

  @ApiPropertyOptional({ description: 'Competencia AAAAMM. Sem isso, a mais recente.', example: '202610' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'competencia tem de ser AAAAMM, ex: 202610' })
  competencia?: string;

  @ApiPropertyOptional({
    description: 'So entram no salario as combinacoes cidade+ocupacao com pelo menos esta amostra (issue #20).',
    default: 30,
  })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;

  @ApiPropertyOptional({ description: 'Quantas ocupacoes por setor', default: 5, maximum: 10 })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  @Max(10)
  ocupacoes: number = 5;
}

export class OcupacaoDoSetor {
  @ApiProperty({ example: 212405 }) codigoCbo!: number;
  @ApiProperty({ example: 'Analista de Desenvolvimento de Sistemas' }) nome!: string;
  @ApiProperty() admissoes!: number;
}

export class Setor {
  @ApiProperty({ example: 'TI', description: 'TI, Agro, Energia ou Industria (os 4 do README)' }) setor!: string;
  @ApiProperty({ example: ['Informação e Comunicação'], description: 'Secoes CNAE que formam o setor' })
  secoes!: string[];
  @ApiProperty() admissoes!: number;
  @ApiProperty({ description: 'Admissoes - desligamentos, no mes' }) saldo!: number;
  @ApiProperty({ description: 'Cidades com pelo menos uma movimentacao do setor' }) cidades!: number;
  @ApiProperty({
    nullable: true,
    description:
      'Media das medianas de admissao, ponderada pelas admissoes, so com amostra >= amostraMinima. ' +
      'null quando nenhuma combinacao passa do corte.',
  })
  salarioEntrada!: number | null;
  @ApiProperty({ description: 'Quantas admissoes sustentam salarioEntrada. Exiba na tela.' })
  admissoesComSalario!: number;
  @ApiProperty({ type: [OcupacaoDoSetor] }) ocupacoes!: OcupacaoDoSetor[];
}

export class SetoresResposta {
  @ApiProperty({ example: '202610' }) competencia!: string;
  @ApiProperty({ nullable: true, example: 'PE', description: 'null = Brasil inteiro' }) uf!: string | null;
  @ApiProperty({ type: [Setor], description: 'Sempre os 4 setores, do que mais contratou ao que menos' })
  setores!: Setor[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}
