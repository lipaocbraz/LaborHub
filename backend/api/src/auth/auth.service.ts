import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'node:crypto';
import { BancoService } from '../banco/banco.service';

/**
 * Autenticacao e sessao (#23).
 *
 * Decisoes de seguranca, e o porque de cada uma:
 *
 * - A senha vai para bcrypt com custo 12. Nunca e guardada, nem registrada
 *   em log, nem devolvida em resposta.
 *
 * - O access token e curto (15 min) e o refresh e longo (30 dias). Se o
 *   access vazar, a janela de uso e pequena.
 *
 * - O refresh token e guardado como SHA-256 na tabela sessao, nunca em
 *   claro. Vazamento do banco nao entrega sessao de ninguem.
 *
 * - Entrar com email errado e entrar com senha errada dao exatamente a mesma
 *   resposta. Mensagem diferente permitiria descobrir quais emails tem conta
 *   no site, que e dado pessoal.
 *
 * - Quando o email nao existe, ainda assim rodamos um bcrypt descartavel.
 *   Sem isso, a resposta volta rapido demais para email inexistente e
 *   lenta para email existente, e o tempo entrega a mesma informacao que a
 *   mensagem esconde.
 */

const CUSTO_BCRYPT = 12;
const ACCESS_DURA = '15m';
const REFRESH_DIAS = 30;


export interface Credenciais {
  acesso: string;
  renovacao: string;
}

interface LinhaUsuario {
  id: string;
  email: string;
  senha_hash: string;
  nome: string;
}

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);
  private readonly segredo: string;
  private readonly hashFantasma: string;

  constructor(
    private readonly banco: BancoService,
    private readonly jwt: JwtService,
    @Inject(ConfigService) config: ConfigService,
  ) {
    const segredo = config.get<string>('JWT_SECRET');
    if (!segredo || segredo.length < 32) {
      // Falhar na subida, e nao no primeiro login: segredo fraco em
      // producao e pior do que a API nao subir.
      throw new Error(
        'JWT_SECRET ausente ou com menos de 32 caracteres. '
          + 'Gere um com: openssl rand -base64 48',
      );
    }
    this.segredo = segredo;

    // Hash descartavel, gerado na subida a partir de bytes aleatorios.
    //
    // Serve so para gastar o mesmo tempo de bcrypt quando o email nao
    // existe; nunca confere com senha nenhuma, porque ninguem conhece a
    // origem dele.
    //
    // Era uma constante no codigo antes, e o SonarCloud reprovou com
    // Security Rating E: um hash bcrypt escrito no fonte e indistinguivel
    // de credencial vazada, para a ferramenta e para quem le. Gerar na hora
    // resolve a leitura e o alerta de uma vez.
    this.hashFantasma = bcrypt.hashSync(randomBytes(32).toString('hex'), CUSTO_BCRYPT);
  }

  async cadastrar(email: string, senha: string, nome: string): Promise<Credenciais> {
    const hash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    let linhas: { id: string }[];
    try {
      linhas = await this.banco.consultar<{ id: string }>(
        `INSERT INTO usuario (email, senha_hash, nome)
         VALUES ($1, $2, $3) RETURNING id`,
        [email.trim(), hash, nome.trim()],
      );
    } catch (e) {
      // 23505 e violacao de unicidade: o email ja tem conta viva.
      if ((e as { code?: string }).code === '23505') {
        throw new ConflictException('já existe uma conta com esse email');
      }
      throw e;
    }
    return this.emitir(linhas[0].id);
  }

  async entrar(email: string, senha: string): Promise<Credenciais> {
    const linhas = await this.banco.consultar<LinhaUsuario>(
      `SELECT id, email, senha_hash, nome FROM usuario
       WHERE lower(email) = lower($1) AND excluido_em IS NULL`,
      [email.trim()],
    );
    const usuario = linhas[0];

    // Compara sempre, mesmo sem usuario, para o tempo de resposta nao
    // revelar se o email tem conta.
    const confere = await bcrypt.compare(senha, usuario?.senha_hash ?? this.hashFantasma);

    if (!usuario || !confere) {
      throw new UnauthorizedException('email ou senha incorretos');
    }
    return this.emitir(usuario.id);
  }

  async renovar(refresh: string): Promise<Credenciais> {
    const linhas = await this.banco.consultar<{ usuario_id: string }>(
      `SELECT usuario_id FROM sessao
       WHERE token_hash = $1 AND revogado_em IS NULL AND expira_em > now()`,
      [this.hashDoToken(refresh)],
    );
    if (!linhas.length) throw new UnauthorizedException('sessão inválida ou expirada');

    // Rotaciona: o refresh usado morre e um novo nasce. Se alguem roubar um
    // refresh e usar, o dono perde a sessao na proxima renovacao e o roubo
    // fica visivel, em vez de silencioso.
    await this.revogar(refresh);
    return this.emitir(linhas[0].usuario_id);
  }

  async sair(refresh: string): Promise<void> {
    await this.revogar(refresh);
  }

  private async revogar(refresh: string): Promise<void> {
    await this.banco.consultar(
      `UPDATE sessao SET revogado_em = now()
       WHERE token_hash = $1 AND revogado_em IS NULL`,
      [this.hashDoToken(refresh)],
    );
  }

  private async emitir(usuarioId: string): Promise<Credenciais> {
    const acesso = await this.jwt.signAsync(
      { sub: usuarioId },
      { secret: this.segredo, expiresIn: ACCESS_DURA },
    );
    // O refresh e aleatorio, nao e JWT: ele so precisa ser impossivel de
    // adivinhar e poder ser revogado no banco, e um opaco faz isso melhor.
    const renovacao = randomBytes(48).toString('base64url');
    const expira = new Date(Date.now() + REFRESH_DIAS * 86400_000);
    await this.banco.consultar(
      `INSERT INTO sessao (usuario_id, token_hash, expira_em) VALUES ($1, $2, $3)`,
      [usuarioId, this.hashDoToken(renovacao), expira],
    );
    return { acesso, renovacao };
  }

  private hashDoToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
