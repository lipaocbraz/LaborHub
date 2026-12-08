import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BancoService } from '../banco/banco.service';

@ApiTags('saude')
@Controller('saude')
export class SaudeController {
  constructor(private readonly banco: BancoService) {}

  @Get()
  @ApiOperation({ summary: 'A API esta de pe e o banco responde?' })
  async saude() {
    const banco = await this.banco.estaVivo();
    return { api: 'ok', banco: banco ? 'ok' : 'indisponivel' };
  }
}
