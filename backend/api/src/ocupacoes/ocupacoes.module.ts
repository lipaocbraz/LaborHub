import { Module } from '@nestjs/common';
import { OcupacoesController } from './ocupacoes.controller';
import { OcupacoesService } from './ocupacoes.service';

@Module({ controllers: [OcupacoesController], providers: [OcupacoesService] })
export class OcupacoesModule {}
