import { Injectable, NotFoundException } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';

/**
 * Perfil, notificacoes, candidaturas (#24) e os direitos da LGPD (#25).
 *
 * Toda consulta aqui filtra por usuario_id vindo do token, nunca de
 * parametro da requisicao. Sem isso, trocar um id na URL leria o perfil de
 * outra pessoa — e esse e o erro mais comum deste tipo de tela.
 */
@Injectable()
export class UsuarioService {
  constructor(private readonly banco: BancoService) {}

  // ------------------------------------------------------------- perfil
  async verPerfil(usuarioId: string) {
    const linhas = await this.banco.consultar<Record<string, unknown>>(
      `SELECT u.id, u.email, u.nome, u.criado_em AS "criadoEm",
              p.cod_cbo AS "codCbo", p.cod_ibge AS "codIbge", p.nivel, p.resumo
         FROM usuario u
         LEFT JOIN perfil p ON p.usuario_id = u.id
        WHERE u.id = $1 AND u.excluido_em IS NULL`,
      [usuarioId],
    );
    if (!linhas.length) throw new NotFoundException('conta não encontrada');
    return linhas[0];
  }

  async salvarPerfil(
    usuarioId: string,
    dados: { codCbo?: number; codIbge?: number; nivel?: string; resumo?: string },
  ) {
    // Um perfil por pessoa: insere na primeira vez, atualiza nas seguintes.
    await this.banco.consultar(
      `INSERT INTO perfil (usuario_id, cod_cbo, cod_ibge, nivel, resumo)
            VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (usuario_id) DO UPDATE
          SET cod_cbo = EXCLUDED.cod_cbo,
              cod_ibge = EXCLUDED.cod_ibge,
              nivel = EXCLUDED.nivel,
              resumo = EXCLUDED.resumo,
              atualizado_em = now()`,
      [usuarioId, dados.codCbo ?? null, dados.codIbge ?? null, dados.nivel ?? null, dados.resumo ?? null],
    );
    return this.verPerfil(usuarioId);
  }

  // ------------------------------------------------------ notificacoes
  listarNotificacoes(usuarioId: string, apenasNaoLidas = false) {
    return this.banco.consultar(
      `SELECT id, texto, lida_em AS "lidaEm", criado_em AS "criadoEm" FROM notificacao
        WHERE usuario_id = $1 ${apenasNaoLidas ? 'AND lida_em IS NULL' : ''}
        ORDER BY criado_em DESC LIMIT 100`,
      [usuarioId],
    );
  }

  async marcarLida(usuarioId: string, id: string) {
    const linhas = await this.banco.consultar(
      `UPDATE notificacao SET lida_em = now()
        WHERE id = $1 AND usuario_id = $2 AND lida_em IS NULL
        RETURNING id`,
      [id, usuarioId],
    );
    // Nao achou: ou nao existe, ou e de outra pessoa. A resposta e a mesma,
    // para nao revelar que a notificacao existe e e de outro alguem.
    if (!linhas.length) throw new NotFoundException('notificação não encontrada');
  }

  // ------------------------------------------------------ candidaturas
  listarCandidaturas(usuarioId: string) {
    return this.banco.consultar(
      `SELECT id, proposta_ref AS "propostaRef", situacao, criado_em AS "criadoEm" FROM candidatura
        WHERE usuario_id = $1 ORDER BY criado_em DESC`,
      [usuarioId],
    );
  }

  async candidatar(usuarioId: string, propostaRef: string) {
    // ON CONFLICT DO NOTHING em vez de erro: candidatar-se duas vezes a
    // mesma vaga e clique repetido, nao falha que mereca mensagem feia.
    const linhas = await this.banco.consultar(
      `INSERT INTO candidatura (usuario_id, proposta_ref) VALUES ($1, $2)
       ON CONFLICT (usuario_id, proposta_ref) DO NOTHING
       RETURNING id, proposta_ref, situacao, criado_em`,
      [usuarioId, propostaRef],
    );
    if (linhas.length) return linhas[0];
    const jaExiste = await this.banco.consultar(
      `SELECT id, proposta_ref AS "propostaRef", situacao, criado_em AS "criadoEm" FROM candidatura
        WHERE usuario_id = $1 AND proposta_ref = $2`,
      [usuarioId, propostaRef],
    );
    return jaExiste[0];
  }

  async retirarCandidatura(usuarioId: string, id: string) {
    const linhas = await this.banco.consultar(
      `UPDATE candidatura SET situacao = 'retirada'
        WHERE id = $1 AND usuario_id = $2 RETURNING id`,
      [id, usuarioId],
    );
    if (!linhas.length) throw new NotFoundException('candidatura não encontrada');
  }

  // --------------------------------------------------------------- LGPD
  /**
   * Direito de acesso e portabilidade: tudo que guardamos sobre a pessoa,
   * num JSON que ela pode baixar e levar embora.
   *
   * Nao inclui senha_hash nem token de sessao: sao segredos nossos para
   * proteger a conta dela, nao dados sobre ela.
   */
  async exportarDados(usuarioId: string) {
    const [conta] = await this.banco.consultar(
      `SELECT id, email, nome, criado_em AS "criadoEm", atualizado_em AS "atualizadoEm" FROM usuario WHERE id = $1`,
      [usuarioId],
    );
    const [perfil] = await this.banco.consultar(
      `SELECT cod_cbo AS "codCbo", cod_ibge AS "codIbge", nivel, resumo, atualizado_em AS "atualizadoEm" FROM perfil WHERE usuario_id = $1`,
      [usuarioId],
    );
    return {
      geradoEm: new Date().toISOString(),
      conta: conta ?? null,
      perfil: perfil ?? null,
      candidaturas: await this.listarCandidaturas(usuarioId),
      notificacoes: await this.listarNotificacoes(usuarioId),
      observacao:
        'Este arquivo tem tudo que o LaborHub guarda sobre você. Não inclui '
        + 'sua senha nem seus tokens de sessão, que são guardados apenas '
        + 'como hash e servem para proteger a conta, não para descrever você.',
    };
  }

  /**
   * Direito de eliminacao.
   *
   * Marca excluido_em e apaga o que identifica a pessoa, em vez de dar
   * DELETE na linha. O motivo: precisamos poder provar que a exclusao foi
   * pedida e quando, caso ela cobre depois. O que sobra e uma linha sem
   * nome, sem email e sem senha, que nao identifica ninguem.
   *
   * Perfil, candidaturas, notificacoes e sessoes somem de verdade, por
   * CASCADE no banco.
   */
  async excluirConta(usuarioId: string) {
    await this.banco.consultar(
      `UPDATE usuario
          SET excluido_em = now(),
              email = 'excluido+' || id || '@invalido',
              nome = 'conta excluída',
              senha_hash = 'conta-excluida-sem-senha',
              atualizado_em = now()
        WHERE id = $1 AND excluido_em IS NULL`,
      [usuarioId],
    );
    await this.banco.consultar(`DELETE FROM perfil WHERE usuario_id = $1`, [usuarioId]);
    await this.banco.consultar(`DELETE FROM candidatura WHERE usuario_id = $1`, [usuarioId]);
    await this.banco.consultar(`DELETE FROM notificacao WHERE usuario_id = $1`, [usuarioId]);
    await this.banco.consultar(
      `UPDATE sessao SET revogado_em = now() WHERE usuario_id = $1 AND revogado_em IS NULL`,
      [usuarioId],
    );
  }
}
