import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'node:net';
import * as tls from 'node:tls';

interface SmtpResponse {
  code: number;
  lines: string[];
}

interface ResponseWaiter {
  resolve: (response: SmtpResponse) => void;
  reject: (error: Error) => void;
}

function waitForSocket(socket: net.Socket, event: 'connect' | 'secureConnect'): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (error: Error) => {
      socket.off(event, onConnect);
      reject(error);
    };
    const onConnect = () => {
      socket.off('error', onError);
      resolve();
    };
    socket.once(event, onConnect);
    socket.once('error', onError);
  });
}

class SmtpConnection {
  private socket: net.Socket;
  private buffer = '';
  private responseLines: string[] = [];
  private readonly responses: SmtpResponse[] = [];
  private readonly waiters: ResponseWaiter[] = [];

  constructor(socket: net.Socket) {
    this.socket = socket;
    this.attach(socket);
  }

  private readonly onData = (chunk: Buffer | string) => {
    this.buffer += chunk.toString();
    let lineEnd = this.buffer.indexOf('\n');

    while (lineEnd >= 0) {
      const line = this.buffer.slice(0, lineEnd).replace(/\r$/, '');
      this.buffer = this.buffer.slice(lineEnd + 1);
      this.responseLines.push(line);

      const match = line.match(/^(\d{3}) /);
      if (match) {
        const response = { code: Number(match[1]), lines: this.responseLines };
        this.responseLines = [];
        const waiter = this.waiters.shift();
        if (waiter) waiter.resolve(response);
        else this.responses.push(response);
      }

      lineEnd = this.buffer.indexOf('\n');
    }
  };

  private readonly onError = (error: Error) => this.rejectPending(error);
  private readonly onTimeout = () => {
    const error = new Error('SMTP connection timed out.');
    this.rejectPending(error);
    this.socket.destroy(error);
  };

  private attach(socket: net.Socket) {
    this.socket = socket;
    socket.setTimeout(15_000);
    socket.on('data', this.onData);
    socket.on('error', this.onError);
    socket.on('timeout', this.onTimeout);
  }

  private detach() {
    this.socket.off('data', this.onData);
    this.socket.off('error', this.onError);
    this.socket.off('timeout', this.onTimeout);
  }

  private rejectPending(error: Error) {
    while (this.waiters.length) this.waiters.shift()?.reject(error);
  }

  response(): Promise<SmtpResponse> {
    const ready = this.responses.shift();
    if (ready) return Promise.resolve(ready);
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  async command(command: string, acceptedCodes: number[]): Promise<SmtpResponse> {
    this.socket.write(`${command}\r\n`, 'utf8');
    const response = await this.response();
    if (!acceptedCodes.includes(response.code)) {
      throw new Error(`SMTP command rejected with status ${response.code}.`);
    }
    return response;
  }

  writeData(data: string) {
    this.socket.write(data, 'utf8');
  }

  async startTls(host: string) {
    this.detach();
    this.buffer = '';
    this.responseLines = [];
    const rawSocket = this.socket;
    const secureSocket = tls.connect({
      socket: rawSocket,
      ...(net.isIP(host) ? {} : { servername: host }),
      rejectUnauthorized: true,
    });
    this.attach(secureSocket);
    await waitForSocket(secureSocket, 'secureConnect');
  }

  close() {
    this.socket.end();
  }

  destroy() {
    this.socket.destroy();
  }
}

@Injectable()
export class SmtpMailerService {
  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const host = this.config.get<string>('SMTP_HOST')?.trim();
    const from = this.config.get<string>('SMTP_FROM')?.trim();
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const password = this.config.get<string>('SMTP_PASSWORD') ?? '';
    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    return Boolean(
      host &&
        from &&
        Number.isInteger(port) &&
        port > 0 &&
        port < 65536 &&
        ((user && password.length > 0) || (!user && password.length === 0)),
    );
  }

  async sendPasswordResetCode(to: string, code: string): Promise<void> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Password reset email is not configured.');
    }

    const host = this.config.get<string>('SMTP_HOST')!.trim();
    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    const from = this.config.get<string>('SMTP_FROM')!.trim();
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const password = this.config.get<string>('SMTP_PASSWORD') ?? '';
    const secureSetting = this.config.get<string>('SMTP_SECURE')?.trim().toLowerCase();
    const secure = secureSetting ? ['true', '1', 'yes'].includes(secureSetting) : port === 465;
    const fromAddress = this.getMailbox(from);

    if (/[\r\n]/.test(host) || /[\r\n]/.test(from) || /[\r\n]/.test(to)) {
      throw new ServiceUnavailableException('Password reset email is not configured.');
    }

    let client: SmtpConnection | undefined;
    try {
      const socket = secure
        ? tls.connect({
            host,
            port,
            ...(net.isIP(host) ? {} : { servername: host }),
            rejectUnauthorized: true,
          })
        : net.connect({ host, port });
      client = new SmtpConnection(socket);
      await waitForSocket(socket, secure ? 'secureConnect' : 'connect');
      await this.expect(client.response(), [220]);

      const features = await client.command('EHLO bloomroes.online', [250]);
      if (!secure) {
        const supportsStartTls = features.lines.some((line) => /\bSTARTTLS\b/i.test(line));
        if (supportsStartTls) {
          await client.command('STARTTLS', [220]);
          await client.startTls(host);
          await client.command('EHLO bloomroes.online', [250]);
        } else if (!this.isLoopback(host) || user || password) {
          throw new Error('SMTP server does not offer TLS.');
        }
      }

      if (user && password) {
        const credentials = Buffer.from(`\u0000${user}\u0000${password}`).toString('base64');
        const authResponse = await client.command(`AUTH PLAIN ${credentials}`, [235, 334]);
        if (authResponse.code === 334) await client.command(credentials, [235]);
      }

      const toAddress = this.getMailbox(to);
      await client.command(`MAIL FROM:<${fromAddress}>`, [250]);
      await client.command(`RCPT TO:<${toAddress}>`, [250, 251]);
      await client.command('DATA', [354]);

      const subject = Buffer.from('Your BloomRose password reset code', 'utf8').toString('base64');
      const message = [
        `Date: ${new Date().toUTCString()}`,
        `From: ${from}`,
        `To: ${toAddress}`,
        `Subject: =?UTF-8?B?${subject}?=`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        '',
        `Your BloomRose password reset code is ${code}.`,
        'This code expires in 10 minutes and can be used once.',
        'If you did not request a password reset, you can ignore this email.',
      ]
        .join('\r\n')
        .replace(/^\./gm, '..');
      client.writeData(`${message}\r\n.\r\n`);
      await this.expect(client.response(), [250]);
      await client.command('QUIT', [221]).catch(() => undefined);
      client.close();
    } catch {
      client?.destroy();
      throw new ServiceUnavailableException('Unable to send password reset email right now.');
    }
  }

  private async expect(responsePromise: Promise<SmtpResponse>, acceptedCodes: number[]) {
    const response = await responsePromise;
    if (!acceptedCodes.includes(response.code)) {
      throw new Error(`SMTP server rejected the request with status ${response.code}.`);
    }
    return response;
  }

  private getMailbox(value: string): string {
    const match = value.match(/<([^<>]+)>/);
    const address = (match?.[1] || value).trim();
    if (!/^[^\s<>@]+@[^\s<>@]+$/.test(address)) {
      throw new ServiceUnavailableException('Password reset email is not configured.');
    }
    return address;
  }

  private isLoopback(host: string): boolean {
    return ['localhost', '127.0.0.1', '::1'].includes(host.toLowerCase());
  }
}
