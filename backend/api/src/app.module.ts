import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BancoModule } from './banco/banco.module';
import { OcupacoesModule } from './ocupacoes/ocupacoes.module';
import { CompararModule } from './comparar/comparar.module';
import { RegioesModule } from './regioes/regioes.module';
import { SaudeController } from './saude/saude.controller';

@Module({
  imports: [
    // Le o .env da raiz do backend, que e compartilhado com a ingestao.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    BancoModule,
    OcupacoesModule,
    RegioesModule,
    CompararModule,
  ],
  controllers: [SaudeController],
})
export class AppModule {}
