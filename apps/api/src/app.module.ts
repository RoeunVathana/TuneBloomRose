import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AdminModule } from './admin/admin.module';
import { AudioModule } from './audio/audio.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { LibraryModule } from './library/library.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfileModule } from './profile/profile.module';
import { PublicCatalogCacheInterceptor } from './common/public-catalog-cache.interceptor';
import { RedisCacheService } from './common/redis-cache.service';
import { StorageModule } from './storage/storage.module';
import { TranslationModule } from './translation/translation.module';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'TuneBloomRose API',
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    StorageModule,
    TranslationModule,
    AudioModule,
    AuthModule,
    CatalogModule,
    LibraryModule,
    ProfileModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    RedisCacheService,
    {
      provide: APP_INTERCEPTOR,
      useClass: PublicCatalogCacheInterceptor,
    },
  ],
})
export class AppModule {}
