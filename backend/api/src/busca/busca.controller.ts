import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BuscaQuery, RespostaBusca } from './busca.dto';
import { BuscaService } from './busca.service';

@ApiTags('mercado')
@Controller('busca')
export class BuscaController {
  constructor(private readonly servico: BuscaService) {}

  @Get('ocupacoes')
  @ApiOperation({
    summary: 'Busca ocupacao pelo nome que a pessoa usa, nao o do governo',
    description:
      'A CBO, classificacao oficial de ocupacoes, chama "desenvolvedor ' +
      'front-end" de **"Programador de Internet"**. Quem digita o nome de ' +
      'hoje nao encontra nada sem esta traducao.\n\n' +
      '**`correspondenciaExata: false`** marca o caso em que o apelido NAO e ' +
      'a mesma profissao, apenas a mais proxima que existe. "Cientista de ' +
      'Dados" cai em "Administrador de Banco de Dados". A tela tem de avisar, ' +
      'senao o produto mente.\n\n' +
      'O que de fato nao existe na CBO: UX, UI, DevOps, SRE, Cientista de ' +
      'Dados, Engenheiro de Dados.\n\n' +
      'O que existe e surpreende: "Analista de Midias Sociais" (253405), ' +
      '"Influenciador Digital" (253410) e "Oficial de Protecao de Dados ' +
      'Pessoais (DPO)" (142135). A CBO foi atualizada, so nao na parte de ' +
      'tecnologia.',
  })
  @ApiOkResponse({ type: RespostaBusca })
  buscar(@Query() q: BuscaQuery): Promise<RespostaBusca> {
    return this.servico.buscar(q);
  }
}
