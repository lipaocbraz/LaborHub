import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RecorteQuery, paraNum } from '../comum/recorte.dto';

export class ContratandoQuery extends RecorteQuery {
  @ApiProperty({ description: 'Codigo CBO 2002, 6 digitos. Desenvolvedor = 212405.', example: 212405 })
  @paraNum()
  @IsInt({ message: 'ocupacao tem de ser um numero (codigo CBO, 6 digitos)' })
  ocupacao!: number;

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
