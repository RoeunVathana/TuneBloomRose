import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateUserSongDto, UpdateProfileDto, UpdateUserSongDto } from './dto/profile.dto';
import { ProfileService } from './profile.service';

@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getProfile(@CurrentUser() user: AuthUser) {
    return this.profileService.getProfile(user.id);
  }

  @Patch()
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profileService.updateProfile(user.id, dto);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.profileService.uploadAvatar(user.id, file);
  }

  @Get('songs')
  listMySongs(@CurrentUser() user: AuthUser) {
    return this.profileService.listMySongs(user.id);
  }

  @Post('songs')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'audio', maxCount: 1 },
        { name: 'cover', maxCount: 1 },
      ],
      {
        limits: { fileSize: 100 * 1024 * 1024 },
      },
    ),
  )
  createMySong(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateUserSongDto,
    @UploadedFiles()
    files?: {
      audio?: Express.Multer.File[];
      cover?: Express.Multer.File[];
    },
  ) {
    return this.profileService.createMySong(
      user.id,
      dto,
      files?.audio?.[0],
      files?.cover?.[0],
    );
  }

  @Patch('songs/:id')
  updateMySong(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserSongDto,
  ) {
    return this.profileService.updateMySong(user.id, user.role, id, dto);
  }

  @Delete('songs/:id')
  deleteMySong(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profileService.deleteMySong(user.id, user.role, id);
  }
}
