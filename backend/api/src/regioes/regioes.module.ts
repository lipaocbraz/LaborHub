import { Module } from '@nestjs/common';
import { OcupacoesModule } from '../ocupacoes/ocupacoes.module';
import { RegioesController } from './regioes.controller';
import { RegioesService } from './regioes.service';

@Module({
  imports: [OcupacoesModule],
  controllers: [RegioesController],
  providers: [RegioesService],
})
export class RegioesModule {}
