import { Module } from '@nestjs/common';
import { SalariosController } from './salarios.controller';
import { SalariosService } from './salarios.service';

@Module({ controllers: [SalariosController], providers: [SalariosService] })
export class SalariosModule {}
