import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

export class FaixasQuery {
  @ApiProperty({ description: 'Codigo IBGE, 7 digitos', example: 2611606 })
  @Transform(({ value }) => (value === undefined ? value : Number(value)))
  @IsInt({ message: 'municipio tem de ser um numero (codigo IBGE, 7 digitos)' })
  municipio!: number;

  @ApiProperty({ description: 'Codigo CBO 2002 da ocupacao', example: 317210 })
  @Transform(({ value }) => (value === undefined ? value : Number(value)))
  @IsInt({ message: 'ocupacao tem de ser um codigo CBO numerico' })
  ocupacao!: number;

  @ApiPropertyOptional({ description: 'Ano da RAIS', default: 2025 })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? value : Number(value)))
  @IsInt()
  ano?: number;
}

export class FaixaNivel {
  @ApiProperty({ enum: ['estagiario', 'junior', 'pleno', 'senior'] })
  nivel!: string;
  @ApiProperty({ example: 1510 }) minimo!: number;
  @ApiProperty({ example: 2095 }) mediana!: number;
  @ApiProperty({ example: 3590 }) maximo!: number;
  @ApiProperty({ example: 884 }) amostra!: number;
}

export class FaixasResposta {
  @ApiProperty({ example: 317210 }) codigoCbo!: number;
  @ApiProperty({ example: 'Analista de Desenvolvimento de Sistemas' })
  nome!: string;
  @ApiProperty({ example: { codigoIbge: 2611606, nome: 'Recife', uf: 'PE' } })
  municipio!: { codigoIbge: number; nome: string; uf: string };
  @ApiProperty({ example: 2025 }) ano!: number;

  @ApiProperty({ type: [FaixaNivel] })
  niveis!: FaixaNivel[];

  @ApiProperty({
    example: ['estagiario'],
    description:
      'Niveis que a tela pede mas que NAO tem dado. Estagiario nunca tem: ' +
      'estagio nao gera vinculo empregaticio (Lei 11.788/2008), entao o ' +
      'empregador nao declara na RAIS. O numero "Estagiario R$ 1.200 a ' +
      '2.000" do prototipo nao sai de fonte publica nenhuma.',
  })
  niveisSemDado!: string[];

  @ApiProperty({
    description:
      'Como os niveis foram definidos. ISSO PRECISA APARECER NA TELA: o ' +
      'corte entre junior, pleno e senior e convencao nossa, nao do governo.',
    example: {
      fonte: 'RAIS 2025 (Ministerio do Trabalho e Emprego)',
      derivadoDe: 'campo "Tempo Emprego", em meses',
      cortes: { junior: 'ate 2 anos', pleno: '2 a 5 anos', senior: '5+ anos' },
      filtros: 'CLT urbano, vinculo ativo em 31/12, remuneracao maior que zero',
      aviso:
        'Nenhuma fonte publica classifica profissionais por nivel. O recorte ' +
        'e nosso, a partir do tempo de emprego.',
    },
  })
  metodologia!: Record<string, unknown>;
}
