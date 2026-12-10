import { Module } from '@nestjs/common';
import { BancoModule } from '../banco/banco.module';
import { AuthModule } from '../auth/auth.module';
import { UsuarioController } from './usuario.controller';
import { UsuarioService } from './usuario.service';

@Module({
  imports: [BancoModule, AuthModule],
  controllers: [UsuarioController],
  providers: [UsuarioService],
})
export class UsuarioModule {}
