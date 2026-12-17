import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { from, of, switchMap, tap, type Observable } from 'rxjs';
import { RedisCacheService } from './redis-cache.service';

interface HttpRequest {
  method: string;
  path: string;
  originalUrl: string;
  headers: { authorization?: string; cookie?: string };
}

@Injectable()
export class PublicCatalogCacheInterceptor implements NestInterceptor {
  constructor(private readonly cache: RedisCacheService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<HttpRequest>();
    if (!this.isCacheable(request)) return next.handle();

    const urlKey = createHash('sha256').update(request.originalUrl || request.path).digest('hex');
    const key = `tunebloomrose:catalog:v1:${urlKey}`;

    return from(this.cache.get(key).catch(() => null)).pipe(
      switchMap((cached) => {
        if (cached !== null) {
          try {
            return of(JSON.parse(cached) as unknown);
          } catch {
            // Treat malformed cache entries as misses and replace them below.
          }
        }

        return next.handle().pipe(
          tap((result: unknown) => {
            if (result === undefined) return;
            try {
              const serialized = JSON.stringify(result);
              if (serialized && Buffer.byteLength(serialized, 'utf8') <= 1_000_000) {
                void this.cache.set(key, serialized).catch(() => undefined);
              }
            } catch {
              // A cache write must never fail the catalog response.
            }
          }),
        );
      }),
    );
  }

  private isCacheable(request: HttpRequest): boolean {
    if (request.method !== 'GET' || request.headers.authorization || request.headers.cookie) {
      return false;
    }

    return /^\/api\/(?:home|songs(?:\/[^/]+)?|artists(?:\/[^/]+)?|albums(?:\/[^/]+)?|genres(?:\/[^/]+)?|search)$/.test(
      request.path,
    );
  }
}
