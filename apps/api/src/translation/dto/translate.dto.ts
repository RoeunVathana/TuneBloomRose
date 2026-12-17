import { ArrayMaxSize, IsArray, IsIn, IsString, MaxLength } from 'class-validator';

export type SupportedTargetLang = 'km' | 'en';

export class TranslateBatchDto {
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  texts!: string[];

  @IsString()
  @IsIn(['km', 'en'])
  target!: SupportedTargetLang;
}
