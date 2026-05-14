import { ACCESS_TOKEN_COOKIE_NAME } from '@app/common/constants';
import { Request } from 'express';
import { ExtractJwt } from 'passport-jwt';

export const TokenExtractor = (req: Request) => {
  if (!req) return null;

  if (req.cookies && req.cookies[ACCESS_TOKEN_COOKIE_NAME])
    return req.cookies[ACCESS_TOKEN_COOKIE_NAME];

  return null;
};
