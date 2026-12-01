import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { env } from '../config/env';
import { generateRefreshToken, hashToken, verifyPassword } from './password.util';
import { AuthTokensDto, PublicUserDto } from './dto/auth.dto';

interface IssuedPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<AuthTokensDto> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    const pair = await this.issuePair(user);
    return { ...pair, expiresIn: env().accessTokenTtlSec, user: this.toPublic(user) };
  }

  async refresh(refreshToken: string): Promise<AuthTokensDto> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token недействителен');
    }

    const pair = await this.issuePair(stored.user);
    const fresh = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(pair.refreshToken) },
    });

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: fresh?.id ?? null },
    });

    return { ...pair, expiresIn: env().accessTokenTtlSec, user: this.toPublic(stored.user) };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<PublicUserDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException();
    }
    return this.toPublic(user);
  }

  private async issuePair(user: User): Promise<IssuedPair> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    const refreshToken = generateRefreshToken();
    const ttlDays = env().refreshTokenTtlDays;
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
      },
    });
    return { accessToken, refreshToken };
  }

  private toPublic(user: { id: string; email: string; name: string; role: Role }): PublicUserDto {
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }
}
