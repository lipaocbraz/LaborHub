import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';

const paraNum = () => Transform(({ value }) => (value === undefined ? value : Number(value)));

export class OportunidadesQuery {
  @ApiProperty({ description: 'Codigo IBGE, 7 digitos. Recife = 2611606.', example: 2611606 })
  @paraNum()
  @IsInt({ message: 'municipio tem de ser um numero (codigo IBGE, 7 digitos)' })
  municipio!: number;

  @ApiPropertyOptional({ description: 'Competencia AAAAMM. Sem isso, a mais recente.', example: '202609' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'competencia tem de ser AAAAMM, ex: 202609' })
  competencia?: string;

  @ApiPropertyOptional({
    description: 'Amostra minima para a ocupacao entrar. Mesmo corte do /ocupacoes (issue #20).',
    default: 30,
  })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;

  @ApiPropertyOptional({
    description:
      'Corte de "pouco conhecida": so entra ocupacao cujo volume de admissoes esta ABAIXO ' +
      'desse percentil entre as ocupacoes do municipio (0.5 = metade menos contratada). ' +
      'DECISAO DE PRODUTO: nao existe dado de "fama" de carreira, usamos volume como proxy.',
    default: 0.5,
  })
  @IsOptional()
  @paraNum()
  @IsNumber()
  @Min(0.05)
  @Max(1)
  percentilVolume: number = 0.5;

  @ApiPropertyOptional({ default: 10, maximum: 50 })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  @Max(50)
  limite: number = 10;
}

export class Oportunidade {
  @ApiProperty({ example: 317210 }) codigoCbo!: number;
  @ApiProperty() nome!: string;
  @ApiProperty({ nullable: true, example: 'J' }) secao!: string | null;
  @ApiProperty({ description: 'Admissoes no mes' }) admissoes!: number;
  @ApiProperty({ description: 'Saldo no mes (admissoes - desligamentos). Sempre > 0 aqui.' }) saldo!: number;
  @ApiProperty({ description: 'Mediana salarial de admissao no mes' }) salarioMediano!: number;
  @ApiProperty({ description: 'Mediana do municipio (mediana das medianas) usada de referencia' })
  medianaDoMunicipio!: number;
  @ApiProperty({ description: 'Quantas admissoes sustentam o salario. Exiba na tela.' }) amostra!: number;
  @ApiProperty({
    description: 'Posicao de volume entre as ocupacoes do municipio: 0 = a menos contratada, 1 = a mais.',
    example: 0.31,
  })
  percentilVolume!: number;
}

export class OportunidadesResposta {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: { codigoIbge: 2611606, nome: 'Recife', uf: 'PE' } })
  municipio!: { codigoIbge: number; nome: string; uf: string };
  @ApiProperty({ description: 'Quantas ocupacoes passaram nos criterios (antes do limite)' }) total!: number;
  @ApiProperty({ type: [Oportunidade] }) oportunidades!: Oportunidade[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}
