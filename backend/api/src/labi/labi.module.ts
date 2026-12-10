import { Module } from '@nestjs/common';
import { LabiController } from './labi.controller';
import { LabiService } from './labi.service';

// Nao importa o BancoModule: entender a pergunta nao precisa do Postgres.
// Assim o Labi funciona mesmo com o banco fora do ar.
@Module({
  controllers: [LabiController],
  providers: [LabiService],
})
export class LabiModule {}
