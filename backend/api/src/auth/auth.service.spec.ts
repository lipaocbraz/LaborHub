import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { BancoService } from '../banco/banco.service';

const SEGREDO = 'x'.repeat(48);

function fazerBanco(respostas: unknown[][]) {
  const fila = [...respostas];
  return {
    consultar: jest.fn().mockImplementation(() => Promise.resolve(fila.shift() ?? [])),
  } as unknown as BancoService;
}

const config = { get: (c: string) => (c === 'JWT_SECRET' ? SEGREDO : undefined) } as ConfigService;

describe('AuthService', () => {
  it('recusa subir sem JWT_SECRET, em vez de falhar so no primeiro login', () => {
    const vazio = { get: () => undefined } as unknown as ConfigService;
    expect(() => new AuthService(fazerBanco([]), new JwtService(), vazio)).toThrow(/JWT_SECRET/);
  });

  it('recusa um JWT_SECRET curto demais', () => {
    const curto = { get: () => 'curto' } as unknown as ConfigService;
    expect(() => new AuthService(fazerBanco([]), new JwtService(), curto)).toThrow(/32/);
  });

  it('cadastra e devolve os dois tokens', async () => {
    const banco = fazerBanco([[{ id: '7' }], []]);
    const auth = new AuthService(banco, new JwtService(), config);
    const cred = await auth.cadastrar('ana@ex.com', 'uma frase bem longa', 'Ana');
    expect(cred.acesso).toBeTruthy();
    expect(cred.renovacao).toBeTruthy();
  });

  it('nao guarda a senha em claro em lugar nenhum', async () => {
    const banco = fazerBanco([[{ id: '7' }], []]);
    const auth = new AuthService(banco, new JwtService(), config);
    await auth.cadastrar('ana@ex.com', 'minha senha secreta', 'Ana');
    const tudo = JSON.stringify((banco.consultar as jest.Mock).mock.calls);
    expect(tudo).not.toContain('minha senha secreta');
  });

  it('nao guarda o token de renovacao em claro', async () => {
    const banco = fazerBanco([[{ id: '7' }], []]);
    const auth = new AuthService(banco, new JwtService(), config);
    const cred = await auth.cadastrar('ana@ex.com', 'uma frase bem longa', 'Ana');
    const tudo = JSON.stringify((banco.consultar as jest.Mock).mock.calls);
    expect(tudo).not.toContain(cred.renovacao);
  });

  it('avisa que o email ja tem conta, em vez de estourar erro cru', async () => {
    const banco = {
      consultar: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' })),
    } as unknown as BancoService;
    const auth = new AuthService(banco, new JwtService(), config);
    await expect(auth.cadastrar('ana@ex.com', 'uma frase bem longa', 'Ana'))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('entra com a senha certa', async () => {
    const hash = await bcrypt.hash('a senha correta', 10);
    const banco = fazerBanco([[{ id: '7', email: 'a@b.c', senha_hash: hash, nome: 'Ana' }], []]);
    const auth = new AuthService(banco, new JwtService(), config);
    await expect(auth.entrar('a@b.c', 'a senha correta')).resolves.toHaveProperty('acesso');
  });

  it('recusa a senha errada', async () => {
    const hash = await bcrypt.hash('a senha correta', 10);
    const banco = fazerBanco([[{ id: '7', email: 'a@b.c', senha_hash: hash, nome: 'Ana' }]]);
    const auth = new AuthService(banco, new JwtService(), config);
    await expect(auth.entrar('a@b.c', 'chute')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('da a MESMA mensagem para email inexistente e senha errada', async () => {
    const hash = await bcrypt.hash('a senha correta', 10);
    const semUsuario = new AuthService(fazerBanco([[]]), new JwtService(), config);
    const comUsuario = new AuthService(
      fazerBanco([[{ id: '7', email: 'a@b.c', senha_hash: hash, nome: 'Ana' }]]),
      new JwtService(), config);

    const erroA = await semUsuario.entrar('naoexiste@b.c', 'x').catch((e: Error) => e.message);
    const erroB = await comUsuario.entrar('a@b.c', 'errada').catch((e: Error) => e.message);
    // Mensagem diferente deixaria descobrir quais emails tem conta no site.
    expect(erroA).toBe(erroB);
  });

  it('recusa renovar com sessao desconhecida', async () => {
    const auth = new AuthService(fazerBanco([[]]), new JwtService(), config);
    await expect(auth.renovar('inventado')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('ao renovar, revoga o token antigo', async () => {
    const banco = fazerBanco([[{ usuario_id: '7' }], [], []]);
    const auth = new AuthService(banco, new JwtService(), config);
    await auth.renovar('o-antigo');
    const sqls = (banco.consultar as jest.Mock).mock.calls.map((c) => String(c[0]));
    expect(sqls.some((s) => s.includes('UPDATE sessao') && s.includes('revogado_em'))).toBe(true);
  });
});

describe('AuthService, protecao de tempo', () => {
  // Esta e a razao de existir o hash fantasma: sem ele, email inexistente
  // responde na hora e email existente demora o bcrypt, e esse tempo conta
  // a mesma coisa que a mensagem de erro esconde.
  it('demora parecido para email que existe e para email que nao existe', async () => {
    const hash = await bcrypt.hash('a senha correta', 12);
    const comUsuario = new AuthService(
      fazerBanco([[{ id: '7', email: 'a@b.c', senha_hash: hash, nome: 'Ana' }]]),
      new JwtService(), config);
    const semUsuario = new AuthService(fazerBanco([[]]), new JwtService(), config);

    const medir = async (f: () => Promise<unknown>) => {
      const t = Date.now();
      await f().catch(() => undefined);
      return Date.now() - t;
    };
    const comTempo = await medir(() => comUsuario.entrar('a@b.c', 'errada'));
    const semTempo = await medir(() => semUsuario.entrar('naoexiste@b.c', 'errada'));

    // Nao exige igualdade: exige que o caso sem usuario nao seja uma ordem
    // de grandeza mais rapido, que e o que entregaria a informacao.
    expect(semTempo).toBeGreaterThan(comTempo * 0.3);
  });
});
