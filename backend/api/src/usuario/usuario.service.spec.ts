import { NotFoundException } from '@nestjs/common';
import { UsuarioService } from './usuario.service';
import { BancoService } from '../banco/banco.service';

function fazerBanco(respostas: unknown[][] = []) {
  const fila = [...respostas];
  return {
    consultar: jest.fn().mockImplementation(() => Promise.resolve(fila.shift() ?? [])),
  } as unknown as BancoService;
}

const chamadas = (b: BancoService) => (b.consultar as jest.Mock).mock.calls;

describe('UsuarioService', () => {
  describe('isolamento entre contas', () => {
    // Este bloco e o mais importante do arquivo. O erro classico desta tela
    // e filtrar pelo id que veio da URL em vez do id que veio do token, e
    // ai qualquer pessoa le o perfil de qualquer outra trocando um numero.

    it('ler perfil filtra pelo usuario do token', async () => {
      const banco = fazerBanco([[{ id: '7' }]]);
      await new UsuarioService(banco).verPerfil('7');
      const [sql, params] = chamadas(banco)[0];
      expect(String(sql)).toMatch(/WHERE u\.id = \$1/);
      expect(params).toEqual(['7']);
    });

    it('marcar notificacao lida exige que ela seja da pessoa', async () => {
      const banco = fazerBanco([[{ id: '1' }]]);
      await new UsuarioService(banco).marcarLida('7', '1');
      const [sql, params] = chamadas(banco)[0];
      expect(String(sql)).toContain('usuario_id = $2');
      expect(params).toEqual(['1', '7']);
    });

    it('notificacao de outra pessoa da "nao encontrada", nao "sem permissao"', async () => {
      // Dizer "sem permissao" revelaria que a notificacao existe e e de
      // outro alguem. "Nao encontrada" nao revela nada.
      const banco = fazerBanco([[]]);
      await expect(new UsuarioService(banco).marcarLida('7', '999'))
        .rejects.toBeInstanceOf(NotFoundException);
    });

    it('retirar candidatura exige que ela seja da pessoa', async () => {
      const banco = fazerBanco([[{ id: '1' }]]);
      await new UsuarioService(banco).retirarCandidatura('7', '1');
      const [sql, params] = chamadas(banco)[0];
      expect(String(sql)).toContain('usuario_id = $2');
      expect(params).toEqual(['1', '7']);
    });

    it('listar candidaturas filtra pela pessoa', async () => {
      const banco = fazerBanco([[]]);
      await new UsuarioService(banco).listarCandidaturas('7');
      expect(chamadas(banco)[0][1]).toEqual(['7']);
    });
  });

  describe('LGPD', () => {
    it('a exportacao NAO inclui senha nem token de sessao', async () => {
      const banco = fazerBanco([
        [{ id: '7', email: 'a@b.c', nome: 'Ana', criado_em: 'x', atualizado_em: 'x' }],
        [{ cod_cbo: 212405 }], [], [],
      ]);
      const dados = await new UsuarioService(banco).exportarDados('7');
      const texto = JSON.stringify(dados);
      expect(texto).not.toContain('senha_hash');
      expect(texto).not.toContain('token_hash');
      // E nenhuma das consultas deve nem pedir esses campos.
      const sqls = chamadas(banco).map((c) => String(c[0])).join(' ');
      expect(sqls).not.toContain('senha_hash');
      expect(sqls).not.toContain('token_hash');
    });

    it('excluir a conta apaga perfil, candidaturas e notificacoes', async () => {
      const banco = fazerBanco();
      await new UsuarioService(banco).excluirConta('7');
      const sqls = chamadas(banco).map((c) => String(c[0]));
      expect(sqls.some((s) => /DELETE FROM perfil/.test(s))).toBe(true);
      expect(sqls.some((s) => /DELETE FROM candidatura/.test(s))).toBe(true);
      expect(sqls.some((s) => /DELETE FROM notificacao/.test(s))).toBe(true);
    });

    it('excluir a conta encerra as sessoes abertas', async () => {
      const banco = fazerBanco();
      await new UsuarioService(banco).excluirConta('7');
      const sqls = chamadas(banco).map((c) => String(c[0])).join(' ');
      expect(sqls).toMatch(/UPDATE sessao SET revogado_em/);
    });

    it('excluir apaga nome e email, e marca quando foi pedido', async () => {
      const banco = fazerBanco();
      await new UsuarioService(banco).excluirConta('7');
      const sql = String(chamadas(banco)[0][0]);
      expect(sql).toContain('excluido_em = now()');
      expect(sql).toMatch(/nome = /);
      expect(sql).toMatch(/email = /);
    });
  });

  describe('perfil', () => {
    it('salvar duas vezes atualiza em vez de duplicar', async () => {
      const banco = fazerBanco([[], [{ id: '7' }]]);
      await new UsuarioService(banco).salvarPerfil('7', { codCbo: 212405 });
      expect(String(chamadas(banco)[0][0])).toContain('ON CONFLICT (usuario_id) DO UPDATE');
    });

    it('conta inexistente da 404 em vez de devolver vazio', async () => {
      const banco = fazerBanco([[]]);
      await expect(new UsuarioService(banco).verPerfil('999'))
        .rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
