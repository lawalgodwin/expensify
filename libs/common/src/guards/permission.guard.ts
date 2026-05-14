import {
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, User } from '../entities';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { RequiredPermissions } from '../decorators';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      RequiredPermissions,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true; // No permissions required, allow access
    }

    const request = context.switchToHttp().getRequest();
    const user: User = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    const userPermissions = await this.getUserPermissions(user.userId);

    request['userPermissions'] = userPermissions;

    const missingPermissions = requiredPermissions.filter(
      (permission) => !userPermissions.includes(permission),
    );

    if (missingPermissions.length > 0) {
      throw new ForbiddenException(
        `User does not have the required permissions: ${missingPermissions.join(
          ', ',
        )}`,
      );
    }

    return true;
  }

  private async getUserPermissions(userId: string): Promise<string[]> {
    // Fetch user permissions from database or any other source
    const userPermissions = await this.entityManager.findBy(Permission, {
      villetoRoles: { users: { userId } },
    });

    const permissions = new Set<string>();
    if (!userPermissions) return [];
    userPermissions.forEach((permission) => {
      permissions.add(permission.name);
    });
    return permissions.size > 0 ? Array.from(permissions) : [];
  }
}
