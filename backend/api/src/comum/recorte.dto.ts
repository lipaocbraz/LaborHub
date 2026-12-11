import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';

export const paraNum = () => Transform(({ value }) => (value === undefined ? value : Number(value)));
const paraUf = () => Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value));

// O recorte comum das secoes com dado do CAGED (/contratando e /setores):
// onde (UF ou Brasil), quando (competencia) e a amostra minima do salario.
export class RecorteQuery {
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
    description:
      'Abaixo desta amostra o salario fica de fora (null): mediana de 3 pessoas nao e referencia. ' +
      'Mesmo corte do /ocupacoes (issue #20).',
    default: 30,
  })
  @IsOptional()
  @paraNum()
  @IsInt()
  @Min(1)
  amostraMinima: number = 30;
}
