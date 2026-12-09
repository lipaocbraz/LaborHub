import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, MinLength } from 'class-validator';

export class BuscaQuery {
  @ApiProperty({
    description:
      'O que a pessoa digitou. Busca no nome oficial da CBO e tambem nos ' +
      'apelidos: "front-end" encontra "Programador de Internet".',
    example: 'desenvolvedor front-end',
  })
  @IsString()
  @MinLength(2, { message: 'termo precisa de pelo menos 2 letras' })
  termo!: string;

  @ApiPropertyOptional({
    description: 'Codigo IBGE. Com ele, a resposta traz os dados do municipio.',
    example: 2611606,
  })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? value : Number(value)))
  @IsInt()
  municipio?: number;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? value : Number(value)))
  @IsInt()
  limite: number = 10;
}

export class ResultadoBusca {
  @ApiProperty({ example: 317105 }) codigoCbo!: number;

  @ApiProperty({
    example: 'Programador de Internet',
    description: 'O nome que o governo usa. E o que a tela deve mostrar.',
  })
  nomeOficial!: string;

  @ApiProperty({
    example: 'Desenvolvedor Front-end',
    nullable: true,
    description: 'O apelido que casou com a busca, se foi por apelido.',
  })
  casouPor!: string | null;

  @ApiProperty({
    example: false,
    description:
      'false significa que o apelido NAO e a mesma profissao, apenas a mais ' +
      'proxima que existe na CBO. A TELA PRECISA AVISAR: "Cientista de ' +
      'Dados" cai em "Administrador de Banco de Dados" porque ciencia de ' +
      'dados nao existe na classificacao, e o salario de um nao responde ' +
      'pelo outro. Sem esse aviso, o produto mente.',
  })
  correspondenciaExata!: boolean;

  @ApiProperty({
    nullable: true,
    example: { admissoes: 226, salarioMediano: 3200, amostra: 226 },
    description: 'So vem quando a busca informa `municipio`.',
  })
  mercado!: {
    admissoes: number;
    salarioMediano: number | null;
    amostra: number;
  } | null;
}

export class RespostaBusca {
  @ApiProperty({ example: 'desenvolvedor front-end' }) termo!: string;
  @ApiProperty({ type: [ResultadoBusca] }) resultados!: ResultadoBusca[];
  @ApiProperty({
    example:
      'UX, UI, DevOps, SRE e Cientista de Dados nao existem na CBO. A busca ' +
      'devolve a ocupacao mais proxima, marcada com ' +
      'correspondenciaExata=false.',
  })
  aviso!: string;
}
