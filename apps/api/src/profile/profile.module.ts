import { Module } from '@nestjs/common';
import { AudioModule } from '../audio/audio.module';
import { CatalogModule } from '../catalog/catalog.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  imports: [AudioModule, CatalogModule],
  controllers: [ProfileController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
