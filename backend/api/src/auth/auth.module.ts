import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BancoModule } from '../banco/banco.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';

@Module({
  imports: [BancoModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard],
  // JwtModule vai junto: quem importa este modulo para usar o AuthGuard
  // precisa do JwtService que o guard injeta. Sem exportar, o Nest nao
  // resolve a dependencia e a API nao sobe.
  exports: [AuthService, AuthGuard, JwtModule],
})
export class AuthModule {}
