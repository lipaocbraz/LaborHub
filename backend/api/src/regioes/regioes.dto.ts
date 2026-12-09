import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, Matches } from 'class-validator';

export class RegioesQuery {
  @ApiPropertyOptional({
    description:
      'Sigla da UF (ex: PE). Sem isso, devolve regioes e UFs. Com isso, devolve os municipios da UF.',
    example: 'PE',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @Matches(/^[A-Z]{2}$/, { message: 'uf tem de ter 2 letras, ex: PE' })
  uf?: string;

  @ApiPropertyOptional({ description: 'Competencia AAAAMM dos totais. Sem isso, a mais recente.', example: '202609' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'competencia tem de ser AAAAMM, ex: 202609' })
  competencia?: string;
}

export class TotaisMercado {
  @ApiProperty({ example: 22634, description: 'Soma das admissoes do mes (CAGED)' }) admissoes!: number;
  @ApiProperty({ example: 3186 }) saldo!: number;
}

export class UfNo {
  @ApiProperty({ example: 'PE' }) uf!: string;
  @ApiProperty({ example: 185 }) municipios!: number;
  @ApiProperty({ type: TotaisMercado, nullable: true, description: 'null = nenhum municipio da UF tem linha no mes' })
  totais!: TotaisMercado | null;
}

export class RegiaoNo {
  @ApiProperty({ example: 'Nordeste' }) nome!: string;
  @ApiProperty({ type: TotaisMercado, nullable: true }) totais!: TotaisMercado | null;
  @ApiProperty({ type: [UfNo] }) ufs!: UfNo[];
}

export class MunicipioNo {
  @ApiProperty({ example: 2611606 }) codigoIbge!: number;
  @ApiProperty({ example: 'Recife' }) nome!: string;
  @ApiProperty({
    nullable: true,
    type: TotaisMercado,
    description: 'null = municipio sem nenhuma linha no mes. A tela deve dizer "sem dado".',
  })
  totais!: TotaisMercado | null;
}

export class RegioesResposta {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ type: [RegiaoNo], required: false }) regioes?: RegiaoNo[];
  @ApiProperty({ example: 'PE', required: false }) uf?: string;
  @ApiProperty({ type: [MunicipioNo], required: false }) municipios?: MunicipioNo[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}
