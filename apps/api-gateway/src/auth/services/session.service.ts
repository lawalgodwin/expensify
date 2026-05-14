// session.service.ts
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { RedisClientType } from 'redis';
import { randomBytes } from 'crypto';
import { REDIS_CLIENT } from '@app/common/constants';
import { v4 as uuidv4 } from 'uuid';
import { ConfigService } from '@nestjs/config';
import { isMatch, hash } from '@app/common/helpers';

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
    private configService: ConfigService,
  ) {}

  private sessionKey(sessionId: string) {
    return `sess:${sessionId}`;
  }

  private userSessionsKey(userId: string) {
    return `user_sess:${userId}`; // set of sessionIds
  }

  // create session and return opaque refresh token string
  async createSession(userId: string, meta: Record<string, string> = {}) {
    const sessionId = uuidv4();
    const rawSecret = randomBytes(48).toString('hex'); // secret portion not stored raw
    const hashed = await hash(rawSecret);
    const key = this.sessionKey(sessionId);

    // store as hash
    const mapping: Record<string, string> = {
      userId,
      refreshHash: hashed,
      createdAt: String(Date.now()),
      ...meta,
    };

    // HSET and EXPIRE
    await this.redis.hSet(key, mapping);
    await this.redis.expire(
      key,
      this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC'),
    );

    // add to user's session set
    await this.redis.sAdd(this.userSessionsKey(userId), sessionId);
    await this.redis.expire(
      this.userSessionsKey(userId),
      this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC'),
    );

    // refresh token format: `${sessionId}.${userId}.${rawSecret}` (opaque)
    const refreshToken = `${sessionId}.${userId}.${rawSecret}`;
    return refreshToken;
  }

  // fetch and verify session by sessionId and rawSecret
  async verifySession(sessionId: string, userId: string, rawSecret: string) {
    const key = this.sessionKey(sessionId);
    const existing = await this.redis.hGetAll(key);
    if (!existing || Object.keys(existing).length === 0)
      return { ok: false, reason: 'not_found' };

    if (existing.userId !== userId) {
      return { ok: false, reason: 'mismatch_user' };
    }
    const refreshHash = existing.refreshHash;
    const ok = await isMatch(rawSecret, refreshHash);
    if (!ok) return { ok: false, reason: 'bad_secret' };

    // optionally touch TTL
    await this.redis.expire(
      key,
      this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC'),
    );
    await this.redis.expire(
      this.userSessionsKey(userId),
      this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC'),
    );

    return { ok: true, session: existing };
  }

  // async createPasswordResetSession(userId: string) {
  //   const sessionId = `pwdreset:${uuidv4()}`;
  //   const key = this.sessionKey(sessionId);
  //   const mapping: Record<string, string> = {
  //     userId,
  //     createdAt: String(Date.now()),
  //   };
  //   await this.redis.hSet(key, mapping);
  //   await this.redis.expire(
  //     key,
  //     this.configService.getOrThrow<number>('PASSWORD_RESET_TOKEN_EXPIRES_SEC'),
  //   );
  //   return sessionId;
  // }

  // rotate session: create new session and delete old sessionId
  async rotateSession(
    oldSessionId: string,
    userId: string,
    meta: Record<string, string> = {},
  ) {
    // create new
    const newToken = await this.createSession(userId, meta);

    // remove old
    await this.deleteSession(oldSessionId, userId);

    return newToken;
  }

  // delete a single session
  async deleteSession(sessionId: string, userId?: string) {
    const key = this.sessionKey(sessionId);
    // if userId provided, remove from set
    if (userId) {
      await this.redis.sRem(this.userSessionsKey(userId), sessionId);
    } else {
      // try to get userId by fetching session
      const existing = await this.redis.hGetAll(key);
      if (existing && existing.userId) {
        await this.redis.sRem(this.userSessionsKey(existing.userId), sessionId);
      }
    }
    await this.redis.del(key);
  }

  // revoke all sessions for a user (logout everywhere)
  async revokeAllSessions(userId: string) {
    const setKey = this.userSessionsKey(userId);
    const sessionIds = await this.redis.sMembers(setKey);
    if (sessionIds && sessionIds.length) {
      const keys = sessionIds.map((id) => this.sessionKey(id)) as string[];
      if (keys.length) await this.redis.del.apply(this.redis, keys);
    }
    await this.redis.del(setKey);
  }

  // list user's session ids (for UI)
  async listSessions(userId: string) {
    return await this.redis.sMembers(this.userSessionsKey(userId));
  }

  async setOnboardingEmailOtp(email: string, otp: string): Promise<void> {
    const key = `onboarding_otp:${email.toLowerCase()}`;
    await this.redis.set(key, otp);
    await this.redis.expire(key, 300); // 5 minutes in seconds
  }

  async setPasswordResetOtp(email: string, otp: string): Promise<void> {
    const key = `password_reset_otp:${email.toLowerCase()}`;
    await this.redis.set(key, otp);
    await this.redis.expire(key, 300); // 5 minutes in seconds
  }

  async validatePasswordResetOtp(email: string, otp: string): Promise<boolean> {
    const key = `password_reset_otp:${email.toLowerCase()}`;
    const storedOtp = await this.redis.get(key);
    if (!storedOtp || storedOtp !== otp) {
      return false;
    }
    await this.redis.del(key);
    return true;
  }

  async setInvitationOtp(email: string, otp: string) {
    const key = `invitation_otp:${email.toLowerCase()}`;
    await this.redis.set(key, otp);
    await this.redis.expire(key, 604800); // 7 days in seconds
  }

  async validateInvitationOtp(email: string, otp: string): Promise<boolean> {
    const key = `invitation_otp:${email.toLowerCase()}`;
    const storedOtp = await this.redis.get(key);
    if (!storedOtp || storedOtp !== otp) {
      return false;
    }
    await this.redis.del(key);
    return true;
  }

  async verifyOnboardingEmailOtp(email: string, otp: string): Promise<boolean> {
    const key = `onboarding_otp:${email.toLowerCase()}`;
    const storedOtp = await this.redis.get(key);
    if (!storedOtp || storedOtp !== otp) {
      return false;
    }
    await this.redis.del(key);
    return true;
  }
}
