import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ListaOcupacoes, ListarOcupacoesQuery } from './ocupacoes.dto';
import { OcupacoesService } from './ocupacoes.service';

@ApiTags('mercado')
@Controller('ocupacoes')
export class OcupacoesController {
  constructor(private readonly servico: OcupacoesService) {}

  @Get()
  @ApiOperation({
    summary: 'Ocupacoes de um municipio, com salario e demanda',
    description:
      'Alimenta a tela de Salarios. Os numeros vem do Novo CAGED agregado ' +
      'por municipio x ocupacao x mes.\n\n' +
      'Dois cuidados ao consumir:\n\n' +
      '1. `faixaSalarial.valorUnico` vem `true` quando nao existe faixa, ' +
      'porque a ocupacao tem piso de convencao coletiva. Acontece em 11% ' +
      'dos casos. A tela nao pode desenhar uma barra de minimo a maximo ai.\n' +
      '2. `amostra` diz quantas admissoes sustentam o numero. Mostre isso ' +
      'ao usuario: o produto promete honestidade.',
  })
  @ApiOkResponse({ type: ListaOcupacoes })
  listar(@Query() q: ListarOcupacoesQuery): Promise<ListaOcupacoes> {
    return this.servico.listar(q);
  }
}
