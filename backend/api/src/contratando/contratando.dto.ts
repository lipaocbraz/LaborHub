import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const paraNum = () => Transform(({ value }) => (value === undefined ? value : Number(value)));
const paraUf = () => Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value));

export class ContratandoQuery {
  @ApiProperty({ description: 'Codigo CBO 2002, 6 digitos. Desenvolvedor = 212405.', example: 212405 })
  @paraNum()
  @IsInt({ message: 'ocupacao tem de ser um numero (codigo CBO, 6 digitos)' })
  ocupacao!: number;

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
    description: 'Abaixo desta amostra o salario da cidade sai como null: mediana de 3 pessoas nao e referencia. Mesmo corte do /ocupacoes (issue #20).',
    default: 30,
  })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;

  @ApiPropertyOptional({ default: 8, maximum: 30 })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  @Max(30)
  limite: number = 8;
}

export class CidadeContratando {
  @ApiProperty({ example: 2611606 }) codigoIbge!: number;
  @ApiProperty({ example: 'Recife' }) nome!: string;
  @ApiProperty({ example: 'PE' }) uf!: string;
  @ApiProperty({ description: 'Admissoes da ocupacao na cidade, no mes' }) admissoes!: number;
  @ApiProperty({ description: 'Admissoes - desligamentos, no mes' }) saldo!: number;
  @ApiProperty({
    nullable: true,
    description: 'Mediana salarial de admissao. null quando a amostra e menor que amostraMinima.',
  })
  salarioMediano!: number | null;
  @ApiProperty({ description: 'Quantas admissoes sustentam o salario. Exiba na tela.' }) amostra!: number;
}

export class ContratandoResposta {
  @ApiProperty({ example: '202610' }) competencia!: string;
  @ApiProperty({ example: { codigoCbo: 212405, nome: 'Analista de Desenvolvimento de Sistemas' } })
  ocupacao!: { codigoCbo: number; nome: string };
  @ApiProperty({ nullable: true, example: 'PE', description: 'null = Brasil inteiro' }) uf!: string | null;
  @ApiProperty({ description: 'Soma de todas as cidades do recorte, nao so das listadas' })
  total!: { admissoes: number; saldo: number; cidades: number };
  @ApiProperty({ type: [CidadeContratando] }) cidades!: CidadeContratando[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}
