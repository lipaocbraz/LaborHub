import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class CadastrarBody {
  @ApiProperty({ example: 'ana@exemplo.com' })
  @IsEmail({}, { message: 'email inválido' })
  @MaxLength(254, { message: 'email longo demais' })
  email!: string;

  // 12 e o minimo recomendado hoje; exigir simbolo e maiuscula leva a gente
  // a senhas curtas e decoradas, que sao piores que uma frase longa.
  @ApiProperty({ example: 'uma frase longa de senha', minLength: 12 })
  @IsString()
  @Length(12, 200, { message: 'a senha precisa ter ao menos 12 caracteres' })
  senha!: string;

  @ApiProperty({ example: 'Ana Souza' })
  @IsString()
  @Length(2, 120, { message: 'nome inválido' })
  nome!: string;
}

export class EntrarBody {
  @ApiProperty({ example: 'ana@exemplo.com' })
  @IsString()
  email!: string;

  @ApiProperty()
  @IsString()
  senha!: string;
}

export class RenovarBody {
  @ApiProperty()
  @IsString()
  renovacao!: string;
}

export class CredenciaisResposta {
  @ApiProperty({ description: 'JWT de acesso, vale 15 minutos' })
  acesso!: string;

  @ApiProperty({ description: 'Token opaco de renovação, vale 30 dias' })
  renovacao!: string;
}
