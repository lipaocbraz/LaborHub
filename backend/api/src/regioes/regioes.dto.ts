import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

const paraInt = () => Transform(({ value }) => (value === undefined ? value : Number(value)));

// ---------------------------------------------------------------------------
// GET /regioes — Brasil por regiao e UF, para o mapa
// ---------------------------------------------------------------------------

export class ListarRegioesQuery {
  @ApiPropertyOptional({
    description: 'Competencia AAAAMM. Sem isso, usa a mais recente no banco.',
    example: '202609',
  })
  @IsOptional()
  competencia?: string;

  @ApiPropertyOptional({
    description:
      'Codigo CBO de 6 digitos. Sem isso, soma todas as ocupacoes ' +
      '(o mercado formal inteiro).',
    example: 317210,
  })
  @IsOptional()
  @paraInt()
  @IsInt({ message: 'ocupacao tem de ser o codigo CBO (6 digitos)' })
  ocupacao?: number;
}

export class TotaisUf {
  @ApiProperty({ example: 'PE' }) uf!: string;
  @ApiProperty({ example: 4210 }) admissoes!: number;
  @ApiProperty({ example: 312 }) saldo!: number;
}

export class TotaisRegiao {
  @ApiProperty({ example: 'Nordeste' }) nome!: string;
  @ApiProperty({ example: 18950 }) admissoes!: number;
  @ApiProperty({ example: 1204 }) saldo!: number;
  @ApiProperty({ type: [TotaisUf] }) ufs!: TotaisUf[];
}

export class MapaRegioes {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({
    example: { codigoCbo: 317210, nome: 'Analista de Desenvolvimento de Sistemas' },
    nullable: true,
    description: 'null quando a consulta soma todas as ocupacoes.',
  })
  ocupacao!: { codigoCbo: number; nome: string } | null;
  @ApiProperty({ type: [TotaisRegiao] }) regioes!: TotaisRegiao[];
  @ApiProperty() metodologia!: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// GET /regioes/municipios/:codigo — hierarquia de um municipio
// ---------------------------------------------------------------------------

export class HierarquiaMunicipio {
  @ApiProperty({ example: 2609600 }) codigoIbge!: number;
  @ApiProperty({ example: 'Olinda' }) nome!: string;
  @ApiProperty({ example: 'Recife', nullable: true }) microrregiao!: string | null;
  @ApiProperty({ example: 'Metropolitana de Recife', nullable: true })
  mesorregiao!: string | null;
  @ApiProperty({ example: 'PE' }) uf!: string;
  @ApiProperty({ example: 'Nordeste' }) regiao!: string;
}

// ---------------------------------------------------------------------------
// GET /regioes/municipios/:codigo/ocupacoes/:cbo — sobe de nivel
// ---------------------------------------------------------------------------

export class SubirNivelQuery {
  @ApiPropertyOptional({ example: '202609' })
  @IsOptional()
  competencia?: string;

  @ApiPropertyOptional({
    description:
      'Amostra minima para um nivel ser considerado confiavel. Mesmo padrao ' +
      'do GET /ocupacoes. Ver issue #20.',
    default: 30,
  })
  @IsOptional()
  @paraInt()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;
}

export type Nivel =
  | 'municipio'
  | 'microrregiao'
  | 'mesorregiao'
  | 'uf'
  | 'regiao'
  | 'brasil';

export class DadoNivel {
  @ApiProperty({
    enum: ['municipio', 'microrregiao', 'mesorregiao', 'uf', 'regiao', 'brasil'],
  })
  nivel!: Nivel;

  @ApiProperty({
    example: 'Recife',
    nullable: true,
    description:
      'null quando o banco ainda nao tem a hierarquia carregada ' +
      '(rodar a ingestao de dicionarios de novo).',
  })
  nome!: string | null;

  @ApiProperty({ example: 41 }) amostra!: number;
  @ApiProperty({ example: 41 }) admissoes!: number;
  @ApiProperty({ example: 3 }) saldo!: number;

  @ApiProperty({
    example: 3150.5,
    nullable: true,
    description:
      'No nivel municipio e a mediana do CAGED. Acima dele e uma ' +
      'APROXIMACAO: media das medianas dos municipios, ponderada pela ' +
      'amostra. A mediana exata exigiria os microdados, que nao guardamos.',
  })
  salarioMediano!: number | null;

  @ApiProperty({ description: 'Se a amostra atinge a amostraMinima.' })
  suficiente!: boolean;
}

export class OcupacaoComConfianca {
  @ApiProperty({ example: '202609' }) competencia!: string;
  @ApiProperty({ example: { codigoCbo: 317210, nome: 'Analista de Desenvolvimento de Sistemas' } })
  ocupacao!: { codigoCbo: number; nome: string };
  @ApiProperty({ type: HierarquiaMunicipio }) municipio!: HierarquiaMunicipio;
  @ApiProperty({ example: 30 }) amostraMinima!: number;

  @ApiProperty({
    type: DadoNivel,
    nullable: true,
    description:
      'O nivel mais proximo do municipio com amostra suficiente. ' +
      'null quando nem o Brasil inteiro atinge a amostra minima.',
  })
  escolhido!: DadoNivel | null;

  @ApiProperty({
    description:
      'true quando o municipio sozinho nao bastou. A tela deve dizer, ' +
      'por exemplo: "Poucos dados em Olinda; mostrando a microrregiao do Recife".',
  })
  subiuDeNivel!: boolean;

  @ApiProperty({
    type: [DadoNivel],
    description: 'Todos os niveis, do municipio ao Brasil, para a tela comparar.',
  })
  niveis!: DadoNivel[];

  @ApiProperty() metodologia!: Record<string, unknown>;
}
