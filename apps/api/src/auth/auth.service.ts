import {
  BadRequestException,
  ConflictException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface GoogleProfileInput {
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

interface SignedOAuthState {
  nonce: string;
  exp: number;
  frontendUrl: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Optional() private readonly storage?: StorageService,
  ) {}

  private async resolveAvatarUrl(raw: string | null): Promise<string | null> {
    if (!raw) return null;
    if (raw.startsWith('avatars/') && this.storage) {
      return (await this.storage.getSignedUrl(raw, 3600)).url;
    }
    return raw;
  }

  isGoogleConfigured(): boolean {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET')?.trim();
    return Boolean(clientId && clientSecret);
  }

  getDefaultFrontendUrl(): string {
    const configured =
      this.config.get<string>('FRONTEND_URL') ||
      this.config.get<string>('CORS_ORIGIN') ||
      'http://localhost:3000';
    return configured.split(',')[0].trim().replace(/\/+$/, '');
  }

  private getGoogleRedirectUri(): string {
    const explicit = this.config.get<string>('GOOGLE_REDIRECT_URI')?.trim();
    if (explicit) return explicit;
    const apiPublic = (this.config.get<string>('API_PUBLIC_URL') || 'http://localhost:4000').replace(
      /\/+$/,
      '',
    );
    return `${apiPublic}/api/auth/google/callback`;
  }

  private getStateSecret(): string {
    return this.config.get<string>('JWT_SECRET') || 'dev-insecure-jwt-secret-change-me';
  }

  private resolveSafeFrontendUrl(requestedOrigin?: string): string {
    const fallback = this.getDefaultFrontendUrl();
    if (!requestedOrigin) return fallback;

    const clean = requestedOrigin.trim().replace(/\/+$/, '');
    const allowedList = (this.config.get<string>('CORS_ORIGIN') || 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''));
    const isDev = (this.config.get<string>('NODE_ENV') || 'development') !== 'production';
    const localLanRegex = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):3000$/;

    if (allowedList.includes(clean) || (isDev && localLanRegex.test(clean))) {
      return clean;
    }
    return fallback;
  }

  signOAuthState(requestedOrigin?: string): string {
    const payload: SignedOAuthState = {
      nonce: crypto.randomBytes(12).toString('hex'),
      exp: Math.floor(Date.now() / 1000) + 600,
      frontendUrl: this.resolveSafeFrontendUrl(requestedOrigin),
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.getStateSecret())
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  verifyOAuthState(state: string): SignedOAuthState {
    const parts = (state || '').split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Invalid OAuth state.');
    }
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.getStateSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid OAuth state signature.');
    }

    let parsed: SignedOAuthState;
    try {
      parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedOAuthState;
    } catch {
      throw new UnauthorizedException('Malformed OAuth state.');
    }

    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('OAuth state has expired.');
    }

    return parsed;
  }

  buildGoogleAuthorizationUrl(requestedOrigin?: string): string {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
    if (!clientId || !this.isGoogleConfigured()) {
      throw new BadRequestException('Google OAuth is not configured on this server.');
    }

    const state = this.signOAuthState(requestedOrigin);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: this.getGoogleRedirectUri(),
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state,
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleGoogleCallback(code: string, state: string): Promise<{
    accessToken: string;
    frontendUrl: string;
  }> {
    const verifiedState = this.verifyOAuthState(state);
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID')?.trim();
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET')?.trim();

    if (!clientId || !clientSecret) {
      throw new BadRequestException('Google OAuth is not configured.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: this.getGoogleRedirectUri(),
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      throw new UnauthorizedException('Failed to exchange Google authorization code.');
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new UnauthorizedException('Google did not return an access token.');
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      throw new UnauthorizedException('Failed to fetch Google user profile.');
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || !profile.email_verified) {
      throw new UnauthorizedException('Google account must have a verified email address.');
    }

    const authResult = await this.loginOrCreateGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      displayName: profile.name?.trim() || profile.email.split('@')[0],
      avatarUrl: profile.picture || null,
    });

    return {
      accessToken: authResult.accessToken,
      frontendUrl: verifiedState.frontendUrl,
    };
  }

  async loginOrCreateGoogleUser(input: GoogleProfileInput) {
    const normalizedEmail = input.email.trim().toLowerCase();

    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ googleId: input.googleId }, { email: normalizedEmail }],
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        googleId: true,
        role: true,
        createdAt: true,
      },
    });

    if (user) {
      if (!user.googleId || (!user.avatarUrl && input.avatarUrl)) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            googleId: user.googleId || input.googleId,
            avatarUrl: user.avatarUrl || input.avatarUrl,
          },
          select: {
            id: true,
            email: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            googleId: true,
            role: true,
            createdAt: true,
          },
        });
      }
    } else {
      const baseUsername =
        normalizedEmail
          .split('@')[0]
          .replace(/[^a-z0-9_]/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 20) || 'listener';

      const existingUsername = await this.prisma.user.findUnique({
        where: { username: baseUsername },
        select: { id: true },
      });

      const finalUsername = existingUsername
        ? `${baseUsername}_${crypto.randomBytes(2).toString('hex')}`
        : baseUsername;

      user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          username: finalUsername,
          displayName: input.displayName.trim().slice(0, 60) || finalUsername,
          passwordHash: null,
          googleId: input.googleId,
          avatarUrl: input.avatarUrl,
          role: Role.USER,
        },
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          googleId: true,
          role: true,
          createdAt: true,
        },
      });
    }

    const accessToken = await this.signToken(user.id, user.email, user.role);
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUsername = dto.username.trim().toLowerCase();

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { username: normalizedUsername }],
      },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      if (existing.email === normalizedEmail) {
        throw new ConflictException('An account with this email already exists.');
      }
      throw new ConflictException('This username is already taken.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        username: normalizedUsername,
        displayName: dto.displayName.trim(),
        passwordHash,
        role: Role.USER,
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
      },
    });

    const accessToken = await this.signToken(user.id, user.email, user.role);
    return { accessToken, user };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'This account uses Google Sign-In. Please click Continue with Google.',
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const accessToken = await this.signToken(user.id, user.email, user.role);
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio ?? null,
        avatarUrl: await this.resolveAvatarUrl(user.avatarUrl),
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    return {
      ...user,
      avatarUrl: await this.resolveAvatarUrl(user.avatarUrl),
    };
  }

  private signToken(userId: string, email: string, role: Role): Promise<string> {
    return this.jwtService.signAsync({
      sub: userId,
      email,
      role,
    });
  }
}
