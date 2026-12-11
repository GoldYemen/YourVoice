import { Controller, Get } from '@nestjs/common';

/** Public, unauthenticated endpoint used by load balancers and monitoring. */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      service: 'yourvoice-gateway',
      at: new Date().toISOString(),
    };
  }
}
