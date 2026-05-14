import { CanActivate, ExecutionContext } from '@nestjs/common';

export class PublicGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    return true;
  }
}
