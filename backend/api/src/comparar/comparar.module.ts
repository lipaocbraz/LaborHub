import { Module } from '@nestjs/common';
import { OcupacoesModule } from '../ocupacoes/ocupacoes.module';
import { CompararController } from './comparar.controller';
import { CompararService } from './comparar.service';

@Module({
  imports: [OcupacoesModule],
  controllers: [CompararController],
  providers: [CompararService],
})
export class CompararModule {}
