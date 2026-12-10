import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EntenderBody, Entendimento } from './labi.dto';
import { LabiService } from './labi.service';

@ApiTags('mentor de bolso')
@Controller('labi')
export class LabiController {
  constructor(private readonly servico: LabiService) {}

  @Post('entender')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Entende a pergunta digitada para o Labi',
    description:
      'Recebe a frase livre e devolve QUAL das perguntas com dado a pessoa ' +
      'quis fazer, e a carreira citada, se houver. Nao devolve resposta: ' +
      'quem monta a resposta e o front, com dado da RAIS e do CAGED.\n\n' +
      'Usa um modelo de linguagem quando LABI_ANTHROPIC_API_KEY esta ' +
      'configurada; sem ela, ou se o modelo falhar, ou acima do limite por ' +
      'hora, usa palavras-chave. O campo `origem` diz qual foi.',
  })
  @ApiOkResponse({ type: Entendimento })
  entender(@Body() corpo: EntenderBody, @Ip() ip: string): Promise<Entendimento> {
    return this.servico.entender(corpo.texto, ip);
  }
}
