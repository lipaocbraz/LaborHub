import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { CadastrarBody, CredenciaisResposta, EntrarBody, RenovarBody } from './auth.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('cadastrar')
  @HttpCode(201)
  @ApiOperation({ summary: 'Cria uma conta e já devolve as credenciais' })
  @ApiResponse({ status: 409, description: 'já existe conta com esse email' })
  cadastrar(@Body() c: CadastrarBody): Promise<CredenciaisResposta> {
    return this.auth.cadastrar(c.email, c.senha, c.nome);
  }

  // Cinco tentativas por minuto. Sem isso, nada impede alguem de testar
  // senha atras de senha ate acertar.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('entrar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Entra com email e senha' })
  @ApiResponse({ status: 401, description: 'email ou senha incorretos' })
  entrar(@Body() c: EntrarBody): Promise<CredenciaisResposta> {
    return this.auth.entrar(c.email, c.senha);
  }

  @Post('renovar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Troca o token de renovação por um par novo' })
  renovar(@Body() c: RenovarBody): Promise<CredenciaisResposta> {
    return this.auth.renovar(c.renovacao);
  }

  @Post('sair')
  @HttpCode(204)
  @ApiOperation({ summary: 'Encerra a sessão' })
  async sair(@Body() c: RenovarBody): Promise<void> {
    await this.auth.sair(c.renovacao);
  }
}
