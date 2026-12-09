import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CompararQuery, CompararResposta } from './comparar.dto';
import { CompararService } from './comparar.service';

@ApiTags('mercado')
@Controller('comparar')
export class CompararController {
  constructor(private readonly servico: CompararService) {}

  @Get()
  @ApiOperation({
    summary: 'Duas carreiras lado a lado no mesmo municipio',
    description:
      'Alimenta a comparacao da tela de Salarios.\n\n' +
      'Se uma das carreiras nao tem dado no mes, ela volta com `temDado: false` e a ' +
      'comparacao percentual vem `null`. A tela deve escrever "sem dado", nunca 0.\n\n' +
      'A diferenca e calculada com as duas medianas do proprio mes. (Licao do Figma: ' +
      'o "-14%" do prototipo usava uma mediana nacional errada; o real era -24%.)',
  })
  @ApiOkResponse({ type: CompararResposta })
  comparar(@Query() q: CompararQuery): Promise<CompararResposta> {
    return this.servico.comparar(q);
  }
}
