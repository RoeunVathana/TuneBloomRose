import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  CreateAlbumDto,
  CreateArtistDto,
  CreateGenreDto,
  UpdateGenreDto,
} from './dto/admin-metadata.dto';
import { CreateSongDto, UpdateSongDto } from './dto/admin-song.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('songs')
  listSongs() {
    return this.adminService.listAllSongs();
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
  uploadSong(
    @Body() dto: CreateSongDto,
    @UploadedFiles()
    files: {
      audio?: Express.Multer.File[];
      cover?: Express.Multer.File[];
    },
  ) {
    return this.adminService.uploadSong(dto, files?.audio?.[0], files?.cover?.[0]);
  }

  @Patch('songs/:id')
  updateSong(@Param('id') id: string, @Body() dto: UpdateSongDto) {
    return this.adminService.updateSong(id, dto);
  }

  @Delete('songs/:id')
  deleteSong(@Param('id') id: string) {
    return this.adminService.deleteSong(id);
  }

  @Post('artists')
  createArtist(@Body() dto: CreateArtistDto) {
    return this.adminService.createArtist(dto);
  }

  @Post('albums')
  createAlbum(@Body() dto: CreateAlbumDto) {
    return this.adminService.createAlbum(dto);
  }

  @Post('genres')
  createGenre(@Body() dto: CreateGenreDto) {
    return this.adminService.createGenre(dto);
  }

  @Patch('genres/:id')
  updateGenre(@Param('id') id: string, @Body() dto: UpdateGenreDto) {
    return this.adminService.updateGenre(id, dto);
  }

  @Delete('genres/:id')
  deleteGenre(@Param('id') id: string) {
    return this.adminService.deleteGenre(id);
  }
}
