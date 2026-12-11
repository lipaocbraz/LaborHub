import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SetoresQuery, SetoresResposta } from './setores.dto';
import { SetoresService } from './setores.service';

@ApiTags('mercado')
@Controller('setores')
export class SetoresController {
  constructor(private readonly servico: SetoresService) {}

  @Get()
  @ApiOperation({
    summary: 'Contratacoes do mes nos 4 setores do produto (TI, Agro, Energia, Industria)',
    description:
      'Alimenta "Setores" em Empresas. Nao e lista de empresas: o CAGED nao identifica o ' +
      'empregador. Totais por setor sao aproximados (secao predominante de cada cidade+ocupacao).',
  })
  @ApiOkResponse({ type: SetoresResposta })
  listar(@Query() q: SetoresQuery): Promise<SetoresResposta> {
    return this.servico.listar(q);
  }
}
