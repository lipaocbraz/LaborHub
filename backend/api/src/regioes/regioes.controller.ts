import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RegioesQuery, RegioesResposta } from './regioes.dto';
import { RegioesService } from './regioes.service';

@ApiTags('mercado')
@Controller('regioes')
export class RegioesController {
  constructor(private readonly servico: RegioesService) {}

  @Get()
  @ApiOperation({
    summary: 'Hierarquia do IBGE (regiao > UF > municipio) com totais do mes',
    description:
      'Alimenta o mapa. Sem parametro devolve as 5 regioes com suas UFs; com `?uf=PE` ' +
      'devolve os municipios da UF. Evita mandar os 5.571 municipios de uma vez.\n\n' +
      'Os totais sao admissoes e saldo do CAGED no mes. Nao ha salario aqui de proposito: ' +
      'somar medianas nao faz sentido.',
  })
  @ApiOkResponse({ type: RegioesResposta })
  listar(@Query() q: RegioesQuery): Promise<RegioesResposta> {
    return this.servico.listar(q);
  }
}
