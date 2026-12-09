import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FaixasQuery, FaixasResposta } from './salarios.dto';
import { SalariosService } from './salarios.service';

@ApiTags('mercado')
@Controller('salarios')
export class SalariosController {
  constructor(private readonly servico: SalariosService) {}

  @Get('faixas')
  @ApiOperation({
    summary: 'Faixa salarial por nivel (Junior / Pleno / Senior)',
    description:
      'Alimenta o bloco "Faixa salarial por nivel" da tela de Salarios.\n\n' +
      'Vem da RAIS, que mostra quanto ganha quem **ja esta** na carreira. ' +
      'Nao confundir com `/ocupacoes`, que vem do CAGED e mostra o salario ' +
      'de **quem acabou de ser contratado**. As duas fontes medem coisas ' +
      'diferentes e nao devem ser somadas nem comparadas direto: medido em ' +
      'Recife, Analista de Desenvolvimento deu R$ 3.200 no CAGED (admissoes ' +
      'de set/2026) e R$ 2.095 de mediana junior na RAIS (estoque de 2025).\n\n' +
      '**`niveisSemDado` quase sempre traz `estagiario`.** Estagio nao gera ' +
      'vinculo empregaticio (Lei 11.788/2008), entao nao e declarado na ' +
      'RAIS. A tela precisa esconder esse nivel ou buscar outra fonte.\n\n' +
      '**Exiba `metodologia`.** O corte entre niveis e convencao nossa, nao ' +
      'do governo, e o produto promete honestidade.',
  })
  @ApiOkResponse({ type: FaixasResposta })
  faixas(@Query() q: FaixasQuery): Promise<FaixasResposta> {
    return this.servico.faixas(q);
  }
}
