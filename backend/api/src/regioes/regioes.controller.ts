import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  HierarquiaMunicipio,
  ListarRegioesQuery,
  MapaRegioes,
  OcupacaoComConfianca,
  SubirNivelQuery,
} from './regioes.dto';
import { RegioesService } from './regioes.service';

@ApiTags('mercado')
@Controller('regioes')
export class RegioesController {
  constructor(private readonly servico: RegioesService) {}

  @Get()
  @ApiOperation({
    summary: 'Brasil por regiao e UF, para o mapa',
    description:
      'Alimenta o card "Oportunidades pelo Brasil" da Home e a tela Brasil. ' +
      'Sem `ocupacao`, soma o mercado formal inteiro; com ela, so aquela CBO.',
  })
  @ApiOkResponse({ type: MapaRegioes })
  mapa(@Query() q: ListarRegioesQuery): Promise<MapaRegioes> {
    return this.servico.mapa(q);
  }

  @Get('municipios/:codigo')
  @ApiOperation({
    summary: 'Hierarquia do IBGE acima de um municipio',
    description: 'Microrregiao, mesorregiao, UF e regiao. Codigo IBGE de 7 digitos.',
  })
  @ApiOkResponse({ type: HierarquiaMunicipio })
  hierarquia(@Param('codigo', ParseIntPipe) codigo: number): Promise<HierarquiaMunicipio> {
    return this.servico.hierarquia(codigo);
  }

  @Get('municipios/:codigo/ocupacoes/:cbo')
  @ApiOperation({
    summary: 'Ocupacao num municipio, subindo de nivel se a amostra for pequena',
    description:
      'Resolve o problema de amostra pequena: se Olinda tem pouca gente ' +
      'numa profissao, devolve a microrregiao, depois a mesorregiao, a UF, ' +
      'a regiao e o Brasil, parando no primeiro nivel confiavel.\n\n' +
      'A tela deve avisar quando `subiuDeNivel` for `true`. Acima do ' +
      'municipio o salario e aproximado (ver `metodologia`).',
  })
  @ApiOkResponse({ type: OcupacaoComConfianca })
  comConfianca(
    @Param('codigo', ParseIntPipe) codigo: number,
    @Param('cbo', ParseIntPipe) cbo: number,
    @Query() q: SubirNivelQuery,
  ): Promise<OcupacaoComConfianca> {
    return this.servico.comConfianca(codigo, cbo, q);
  }
}
