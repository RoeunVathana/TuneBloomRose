import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'node:net';

type RedisReply = string | number | null;

interface ParsedRedisReply {
  value: RedisReply;
  consumed: number;
  error?: string;
}

@Injectable()
export class RedisCacheService {
  private readonly host: string;
  private readonly port: number;
  private readonly username: string;
  private readonly password: string;
  private readonly database: number;
  private readonly timeoutMs: number;
  private readonly ttlSeconds: number;
  private readonly enabled: boolean;

  constructor(config: ConfigService) {
    const rawUrl = config.get<string>('REDIS_URL')?.trim() || '';
    let redisUrl: URL | null = null;
    try {
      redisUrl = rawUrl ? new URL(rawUrl) : null;
    } catch {
      redisUrl = null;
    }

    const database = Number(redisUrl?.pathname.replace(/^\//, '') || 0);
    const port = Number(redisUrl?.port || 6379);
    this.enabled = Boolean(
      redisUrl &&
        redisUrl.protocol === 'redis:' &&
        redisUrl.hostname &&
        Number.isInteger(port) &&
        port > 0 &&
        port < 65536 &&
        Number.isInteger(database) &&
        database >= 0,
    );
    this.host = redisUrl?.hostname || '';
    this.port = port;
    this.username = decodeURIComponent(redisUrl?.username || '');
    this.password = decodeURIComponent(redisUrl?.password || '');
    this.database = database;
    this.timeoutMs = this.toBoundedNumber(config.get<string>('REDIS_TIMEOUT_MS'), 400, 100, 5000);
    this.ttlSeconds = this.toBoundedNumber(
      config.get<string>('REDIS_CACHE_TTL_SECONDS'),
      30,
      1,
      300,
    );
  }

  async get(key: string): Promise<string | null> {
    if (!this.enabled) return null;
    const result = await this.execute(['GET', key]);
    return typeof result === 'string' ? result : null;
  }

  async set(key: string, value: string): Promise<void> {
    if (!this.enabled) return;
    await this.execute(['SET', key, value, 'EX', String(this.ttlSeconds)]);
  }

  private async execute(command: string[]): Promise<RedisReply> {
    const setupCommands: string[][] = [];
    if (this.password) {
      setupCommands.push(
        this.username
          ? ['AUTH', this.username, this.password]
          : ['AUTH', this.password],
      );
    }
    if (this.database > 0) setupCommands.push(['SELECT', String(this.database)]);
    const commands = [...setupCommands, command];

    return new Promise<RedisReply>((resolve, reject) => {
      let socket: net.Socket | undefined;
      let buffer = Buffer.alloc(0);
      const replies: ParsedRedisReply[] = [];
      let settled = false;

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        socket?.destroy();
        reject(error);
      };

      try {
        socket = net.createConnection({ host: this.host, port: this.port });
        socket.setNoDelay(true);
        socket.setTimeout(this.timeoutMs);
      } catch (error) {
        fail(error instanceof Error ? error : new Error('Redis connection failed.'));
        return;
      }

      socket.once('connect', () => {
        if (!socket || settled) return;
        socket.write(Buffer.concat(commands.map((item) => this.encodeCommand(item))));
      });

      socket.on('data', (chunk: Buffer) => {
        if (settled) return;
        buffer = Buffer.concat([buffer, chunk]);

        while (true) {
          const parsed = this.parseReply(buffer);
          if (!parsed) break;
          buffer = buffer.subarray(parsed.consumed);
          replies.push(parsed);
          if (parsed.error) {
            fail(new Error('Redis returned a cache command error.'));
            return;
          }
        }

        if (replies.length === commands.length) {
          settled = true;
          socket?.end();
          resolve(replies[replies.length - 1].value);
        }
      });

      socket.once('error', fail);
      socket.once('timeout', () => fail(new Error('Redis cache request timed out.')));
      socket.once('close', () => {
        if (!settled) fail(new Error('Redis closed the cache connection.'));
      });
    });
  }

  private encodeCommand(parts: string[]): Buffer {
    const chunks: Buffer[] = [Buffer.from(`*${parts.length}\r\n`, 'ascii')];
    for (const part of parts) {
      const bytes = Buffer.from(part, 'utf8');
      chunks.push(Buffer.from(`$${bytes.length}\r\n`, 'ascii'), bytes, Buffer.from('\r\n'));
    }
    return Buffer.concat(chunks);
  }

  private parseReply(buffer: Buffer): ParsedRedisReply | null {
    if (buffer.length < 3) return null;
    const prefix = String.fromCharCode(buffer[0]);
    const lineEnd = buffer.indexOf('\r\n');
    if (lineEnd < 0) return null;
    const line = buffer.toString('utf8', 1, lineEnd);
    const lineBytes = lineEnd + 2;

    if (prefix === '+' || prefix === '-') {
      return {
        value: prefix === '+' ? line : null,
        consumed: lineBytes,
        ...(prefix === '-' ? { error: line } : {}),
      };
    }
    if (prefix === ':') {
      const value = Number(line);
      return Number.isFinite(value) ? { value, consumed: lineBytes } : null;
    }
    if (prefix !== '$') return null;

    const length = Number(line);
    if (!Number.isInteger(length) || length < -1) return null;
    if (length === -1) return { value: null, consumed: lineBytes };

    const totalBytes = lineBytes + length + 2;
    if (buffer.length < totalBytes) return null;
    return {
      value: buffer.toString('utf8', lineBytes, lineBytes + length),
      consumed: totalBytes,
    };
  }

  private toBoundedNumber(value: string | undefined, fallback: number, min: number, max: number) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
  }
}
