import { Module } from '@nestjs/common';
import { ContratandoController } from './contratando.controller';
import { ContratandoService } from './contratando.service';

@Module({ controllers: [ContratandoController], providers: [ContratandoService] })
export class ContratandoModule {}
