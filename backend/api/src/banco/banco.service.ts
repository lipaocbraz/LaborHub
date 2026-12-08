import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, QueryResultRow } from 'pg';

/**
 * Acesso ao Postgres.
 *
 * Usa `pg` direto, sem ORM, de proposito. As consultas de mercado sao
 * agregacoes com percentil e janela — SQL expressa isso melhor que um
 * query builder, e fica legivel para quem for conferir a conta depois.
 *
 * A Frente C (area do usuario) tem outro perfil: muitos CRUDs simples, onde
 * um ORM ajuda. Se quiserem usar TypeORM ou Prisma lá, nada impede: as duas
 * metades do banco nao compartilham tabela nenhuma.
 */
@Injectable()
export class BancoService implements OnModuleDestroy {
  private readonly log = new Logger(BancoService.name);
  private readonly pool: Pool;

  constructor(@Inject(ConfigService) config: ConfigService) {
    const url = config.get<string>('DATABASE_URL');
    if (!url) {
      throw new Error(
        'DATABASE_URL nao definida. Copie backend/.env.example para .env.',
      );
    }
    this.pool = new Pool({ connectionString: url, max: 10 });
    this.pool.on('error', (e) => this.log.error(`pool: ${e.message}`));
  }

  async consultar<T extends QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    const inicio = Date.now();
    const r = await this.pool.query<T>(sql, params);
    const ms = Date.now() - inicio;
    if (ms > 500) this.log.warn(`consulta lenta (${ms}ms): ${sql.slice(0, 80)}`);
    return r.rows;
  }

  async estaVivo(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
