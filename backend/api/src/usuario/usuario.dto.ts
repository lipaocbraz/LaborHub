import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export const NIVEIS = ['estagiario', 'junior', 'pleno', 'senior'] as const;

export class SalvarPerfilBody {
  @ApiPropertyOptional({ example: 212405, description: 'Código CBO da carreira de interesse' })
  @IsOptional() @IsInt() @Min(100000) @Max(999999)
  codCbo?: number;

  @ApiPropertyOptional({ example: 2611606, description: 'Código IBGE do município' })
  @IsOptional() @IsInt() @Min(1000000) @Max(9999999)
  codIbge?: number;

  @ApiPropertyOptional({ enum: NIVEIS })
  @IsOptional() @IsIn(NIVEIS, { message: `nível tem de ser um de: ${NIVEIS.join(', ')}` })
  nivel?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional() @IsString() @Length(0, 2000)
  resumo?: string;
}

export class CandidatarBody {
  @ApiProperty({
    example: 'mock:p1',
    description:
      'Referência da proposta. É texto solto, e não id de vaga, porque não '
      + 'existe vaga real no banco: CAGED e RAIS não trazem empregador.',
  })
  @IsString() @Length(1, 200)
  propostaRef!: string;
}
