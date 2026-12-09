import { Module } from '@nestjs/common';
import { OcupacoesController } from './ocupacoes.controller';
import { OcupacoesService } from './ocupacoes.service';

@Module({
  controllers: [OcupacoesController],
  providers: [OcupacoesService],
  // exportado para reaproveitar competenciaMaisRecente (regioes, comparar)
  exports: [OcupacoesService],
})
export class OcupacoesModule {}
