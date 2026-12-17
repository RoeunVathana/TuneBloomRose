import { ConflictException, UnauthorizedException } from '@nestjs/common';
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
    };
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
    );
  });

  it('registers a new user and returns accessToken without passwordHash', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      email: 'aria@tunebloomrose.com',
      username: 'aria',
      displayName: 'Aria Petal',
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
});
