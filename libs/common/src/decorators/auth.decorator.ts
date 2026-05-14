import { SetMetadata } from '@nestjs/common';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from '../constants';
import { Reflector } from '@nestjs/core';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    const user = req?.user;
    return data ? user?.[data] : user;
  },
);

export const Cookies = createParamDecorator(
  (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return data ? request.cookies?.[data] : request.cookies;
  },
);

export const CurrentCompany = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    const company = req?.user.company;
    return data ? company?.[data] : company;
  },
);

export const CurrentUserCompany = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    const user = req?.user;
    const company = user?.company;
    return data ? company?.[data] : company;
  },
);

export const RequiredPermissions = Reflector.createDecorator<string[]>({
  key: PERMISSIONS_KEY,
});
