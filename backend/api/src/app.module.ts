import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BuscaModule } from './busca/busca.module';
import { BancoModule } from './banco/banco.module';
import { OcupacoesModule } from './ocupacoes/ocupacoes.module';
import { SalariosModule } from './salarios/salarios.module';
import { AuthModule } from './auth/auth.module';
import { UsuarioModule } from './usuario/usuario.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CompararModule } from './comparar/comparar.module';
import { RegioesModule } from './regioes/regioes.module';
import { SaudeController } from './saude/saude.controller';

@Module({
  imports: [
    // Le o .env da raiz do backend, que e compartilhado com a ingestao.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    BancoModule,
    BuscaModule,
    OcupacoesModule,
    SalariosModule,
    AuthModule,
    UsuarioModule,
    // Teto geral de requisicoes. O login tem um limite proprio, mais
    // apertado, no proprio controller: sem isso nada impede alguem de
    // testar senha atras de senha.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    RegioesModule,
    CompararModule,
  ],
  controllers: [SaudeController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
