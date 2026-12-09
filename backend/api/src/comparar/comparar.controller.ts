import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Comparacao, CompararQuery } from './comparar.dto';
import { CompararService } from './comparar.service';

@ApiTags('mercado')
@Controller('comparar')
export class CompararController {
  constructor(private readonly servico: CompararService) {}

  @Get()
  @ApiOperation({
    summary: 'Duas ou tres carreiras lado a lado num municipio',
    description:
      'Alimenta o botao "Comparar com outra carreira" da tela de Salarios e o ' +
      'banner "Compare cargos e saiba qual caminho faz mais sentido".\n\n' +
      'Alem do salario, devolve `sinais` (rotatividade, se a carreira esta ' +
      'encolhendo, se o salario e travado por piso): o lado ruim que o ' +
      'canvas promete mostrar.\n\n' +
      'Ainda incompleto, por falta de dado: `faixasPorNivel` fica vazio ate ' +
      'a RAIS entrar (#12, #13) e `grauInstrucaoMaisComum` e sempre null.',
  })
  @ApiOkResponse({ type: Comparacao })
  comparar(@Query() q: CompararQuery): Promise<Comparacao> {
    return this.servico.comparar(q);
  }
}
