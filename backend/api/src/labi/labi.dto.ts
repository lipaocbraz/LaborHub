import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PERGUNTAS } from './palavras-chave';

export class EntenderBody {
  @ApiProperty({ description: 'A frase que a pessoa digitou para o Labi.', example: 'quanto ganha um designer?' })
  @IsString()
  @IsNotEmpty({ message: 'escreva uma pergunta' })
  @MaxLength(300, { message: 'pergunta grande demais (maximo 300 caracteres)' })
  texto!: string;
}

export class Entendimento {
  @ApiProperty({
    enum: Object.keys(PERGUNTAS),
    nullable: true,
    description:
      'Qual das perguntas com dado a pessoa quis fazer. null = o Labi nao sabe ' +
      'responder isso com dado, e a tela deve dizer que nao sabe.',
    example: 'quanto-ganha',
  })
  pergunta!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Codigo CBO da carreira citada na frase. null = nao citou; use a da tela.',
    example: 262410,
  })
  carreira!: number | null;

  @ApiProperty({
    enum: ['ia', 'palavras-chave'],
    description: 'Quem entendeu a frase. palavras-chave quando nao ha chave de IA, o modelo falhou ou o limite estourou.',
  })
  origem!: 'ia' | 'palavras-chave';
}
