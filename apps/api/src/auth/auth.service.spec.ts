import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwtService: { signAsync: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    configService = {
      get: jest.fn((key: string) => {
        const map: Record<string, string> = {
          JWT_SECRET: 'test-jwt-secret-123456',
          CORS_ORIGIN: 'http://localhost:3000',
          API_PUBLIC_URL: 'http://localhost:4000',
          GOOGLE_CLIENT_ID: 'test-google-client-id',
          GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
        };
        return map[key];
      }),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  it('registers a new user and returns accessToken without passwordHash', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      email: 'aria@tunebloomrose.com',
      username: 'aria',
      displayName: 'Aria Petal',
      avatarUrl: null,
      role: Role.USER,
      createdAt: new Date(),
    });

    const result = await service.register({
      email: 'Aria@TuneBloomRose.com',
      username: 'Aria',
      displayName: 'Aria Petal',
      password: 'Password123!',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.email).toBe('aria@tunebloomrose.com');
    expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('throws ConflictException when email already exists', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'existing-1',
      email: 'aria@tunebloomrose.com',
      username: 'other',
    });

    await expect(
      service.register({
        email: 'aria@tunebloomrose.com',
        username: 'aria',
        displayName: 'Aria',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws UnauthorizedException on invalid password', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'aria@tunebloomrose.com',
      passwordHash: hash,
      role: Role.USER,
    });

    await expect(
      service.login({ email: 'aria@tunebloomrose.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects password login on Google-only accounts', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-google',
      email: 'google@tunebloomrose.com',
      passwordHash: null,
      role: Role.USER,
    });

    await expect(
      service.login({ email: 'google@tunebloomrose.com', password: 'AnyPassword123!' }),
    ).rejects.toThrow(/Google Sign-In/i);
  });

  it('signs and verifies OAuth CSRF state and rejects tampered state', () => {
    const state = service.signOAuthState('http://localhost:3000');
    const verified = service.verifyOAuthState(state);
    expect(verified.frontendUrl).toBe('http://localhost:3000');

    expect(() => service.verifyOAuthState(`${state}tampered`)).toThrow(UnauthorizedException);
  });

  it('creates a new user from Google profile and issues JWT', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'google-u1',
      email: 'rose@gmail.com',
      username: 'rose',
      displayName: 'Rose Listener',
      avatarUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
      googleId: 'google-sub-123',
      role: Role.USER,
      createdAt: new Date(),
    });

    const result = await service.loginOrCreateGoogleUser({
      googleId: 'google-sub-123',
      email: 'Rose@Gmail.com',
      displayName: 'Rose Listener',
      avatarUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.avatarUrl).toBe('https://lh3.googleusercontent.com/avatar.jpg');
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'rose@gmail.com',
          googleId: 'google-sub-123',
          passwordHash: null,
        }),
      }),
    );
  });
});
