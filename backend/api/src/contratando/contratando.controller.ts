import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ContratandoQuery, ContratandoResposta } from './contratando.dto';
import { ContratandoService } from './contratando.service';

@ApiTags('mercado')
@Controller('contratando')
export class ContratandoController {
  constructor(private readonly servico: ContratandoService) {}

  @Get()
  @ApiOperation({
    summary: 'Cidades que mais contrataram uma ocupacao no mes',
    description:
      'Alimenta "Onde estao contratando" em Propostas. Nao e lista de vagas: o CAGED nao ' +
      'traz vaga nem empregador. `total` soma todas as cidades do recorte, nao so as listadas. ' +
      'Salario sai null quando a amostra e pequena; a tela deve dizer "poucos dados".',
  })
  @ApiOkResponse({ type: ContratandoResposta })
  listar(@Query() q: ContratandoQuery): Promise<ContratandoResposta> {
    return this.servico.listar(q);
  }
}
