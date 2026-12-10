import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OportunidadesQuery, OportunidadesResposta } from './oportunidades.dto';
import { OportunidadesService } from './oportunidades.service';

@ApiTags('mercado')
@Controller('oportunidades')
export class OportunidadesController {
  constructor(private readonly servico: OportunidadesService) {}

  @Get()
  @ApiOperation({
    summary: 'Carreiras pouco contratadas, mas que estao crescendo e pagam acima da mediana',
    description:
      'Alimenta o bloco de carreiras pouco conhecidas.\n\n' +
      'Nao existe dado de "fama" de uma carreira. Aqui o criterio e explicito e esta em ' +
      '`metodologia.criterios`; a tela deve exibi-lo. Lista vazia e resposta valida: ' +
      'significa que nada passou nos criterios, e a tela deve dizer isso.',
  })
  @ApiOkResponse({ type: OportunidadesResposta })
  listar(@Query() q: OportunidadesQuery): Promise<OportunidadesResposta> {
    return this.servico.listar(q);
  }
}
