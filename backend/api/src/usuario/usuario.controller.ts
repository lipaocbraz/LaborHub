import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { UsuarioService } from './usuario.service';
import { CandidatarBody, SalvarPerfilBody } from './usuario.dto';

type Req = Request & { usuarioId: string };

@ApiTags('minha conta')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class UsuarioController {
  constructor(private readonly usuarios: UsuarioService) {}

  @Get('perfil')
  @ApiOperation({ summary: 'Meu perfil' })
  verPerfil(@Req() req: Req) {
    return this.usuarios.verPerfil(req.usuarioId);
  }

  @Put('perfil')
  @ApiOperation({ summary: 'Cria ou atualiza meu perfil' })
  salvarPerfil(@Req() req: Req, @Body() corpo: SalvarPerfilBody) {
    return this.usuarios.salvarPerfil(req.usuarioId, corpo);
  }

  @Get('notificacoes')
  @ApiOperation({ summary: 'Minhas notificações' })
  notificacoes(@Req() req: Req, @Query('naoLidas') naoLidas?: string) {
    return this.usuarios.listarNotificacoes(req.usuarioId, naoLidas === 'true');
  }

  @Patch('notificacoes/:id/lida')
  @HttpCode(204)
  @ApiOperation({ summary: 'Marca uma notificação como lida' })
  async marcarLida(@Req() req: Req, @Param('id') id: string) {
    await this.usuarios.marcarLida(req.usuarioId, id);
  }

  @Get('candidaturas')
  @ApiOperation({ summary: 'Minhas candidaturas' })
  candidaturas(@Req() req: Req) {
    return this.usuarios.listarCandidaturas(req.usuarioId);
  }

  @Post('candidaturas')
  @HttpCode(201)
  @ApiOperation({ summary: 'Candidatar-se a uma proposta' })
  candidatar(@Req() req: Req, @Body() corpo: CandidatarBody) {
    return this.usuarios.candidatar(req.usuarioId, corpo.propostaRef);
  }

  @Delete('candidaturas/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Retira uma candidatura' })
  async retirar(@Req() req: Req, @Param('id') id: string) {
    await this.usuarios.retirarCandidatura(req.usuarioId, id);
  }

  // ------------------------------------------------------------- LGPD
  @Get('meus-dados')
  @ApiOperation({
    summary: 'Baixa tudo que guardamos sobre você (LGPD, direito de acesso)',
  })
  exportar(@Req() req: Req) {
    return this.usuarios.exportarDados(req.usuarioId);
  }

  @Delete('minha-conta')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Exclui a conta (LGPD, direito de eliminação)',
    description:
      'Apaga perfil, candidaturas e notificações, encerra as sessões e '
      + 'remove nome e email. Não há desfazer.',
  })
  async excluir(@Req() req: Req) {
    await this.usuarios.excluirConta(req.usuarioId);
  }
}
