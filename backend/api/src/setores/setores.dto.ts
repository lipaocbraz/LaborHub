import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RecorteQuery, paraNum } from '../comum/recorte.dto';

export class SetoresQuery extends RecorteQuery {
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
