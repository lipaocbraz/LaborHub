import { Module } from '@nestjs/common';
import { CompararController } from './comparar.controller';
import { CompararService } from './comparar.service';

@Module({ controllers: [CompararController], providers: [CompararService] })
export class CompararModule {}
