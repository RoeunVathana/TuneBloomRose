import { Body, Controller, Post } from '@nestjs/common';
import { TranslateBatchDto } from './dto/translate.dto';
import { TranslationService } from './translation.service';

@Controller('translate')
export class TranslationController {
  constructor(private readonly translationService: TranslationService) {}

  @Post()
  async translateBatch(@Body() dto: TranslateBatchDto) {
    const translations = await this.translationService.translateBatch(dto.texts, dto.target);
    return {
      target: dto.target,
      translations,
    };
  }
}
