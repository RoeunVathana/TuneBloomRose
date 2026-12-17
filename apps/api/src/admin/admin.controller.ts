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
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  CreateAlbumDto,
  CreateArtistDto,
  CreateGenreDto,
  UpdateAlbumDto,
  UpdateArtistDto,
  UpdateGenreDto,
} from './dto/admin-metadata.dto';
import { CreateSongDto, UpdateSongDto } from './dto/admin-song.dto';
import { CreateAdminPlaylistDto, UpdateAdminPlaylistDto } from './dto/admin-playlist.dto';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-user.dto';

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
  updateSong(
    @Param('id') id: string,
    @Body() dto: UpdateSongDto,
    @UploadedFiles()
    files: {
      audio?: Express.Multer.File[];
      cover?: Express.Multer.File[];
    },
  ) {
    return this.adminService.updateSong(id, dto, files?.audio?.[0], files?.cover?.[0]);
  }

  @Delete('songs/:id')
  deleteSong(@Param('id') id: string) {
    return this.adminService.deleteSong(id);
  }

  @Post('artists')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'image', maxCount: 1 }], { limits: { fileSize: 100 * 1024 * 1024 } }))
  createArtist(
    @Body() dto: CreateArtistDto,
    @UploadedFiles() files: { image?: Express.Multer.File[] },
  ) {
    return this.adminService.createArtist(dto, files?.image?.[0]);
  }

  @Patch('artists/:id')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'image', maxCount: 1 }], { limits: { fileSize: 100 * 1024 * 1024 } }))
  updateArtist(
    @Param('id') id: string,
    @Body() dto: UpdateArtistDto,
    @UploadedFiles() files: { image?: Express.Multer.File[] },
  ) {
    return this.adminService.updateArtist(id, dto, files?.image?.[0]);
  }

  @Delete('artists/:id')
  deleteArtist(@Param('id') id: string) {
    return this.adminService.deleteArtist(id);
  }

  @Post('albums')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'cover', maxCount: 1 }], { limits: { fileSize: 100 * 1024 * 1024 } }))
  createAlbum(
    @Body() dto: CreateAlbumDto,
    @UploadedFiles() files: { cover?: Express.Multer.File[] },
  ) {
    return this.adminService.createAlbum(dto, files?.cover?.[0]);
  }

  @Patch('albums/:id')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'cover', maxCount: 1 }], { limits: { fileSize: 100 * 1024 * 1024 } }))
  updateAlbum(
    @Param('id') id: string,
    @Body() dto: UpdateAlbumDto,
    @UploadedFiles() files: { cover?: Express.Multer.File[] },
  ) {
    return this.adminService.updateAlbum(id, dto, files?.cover?.[0]);
  }

  @Delete('albums/:id')
  deleteAlbum(@Param('id') id: string) {
    return this.adminService.deleteAlbum(id);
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

  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @Post('users')
  createUser(@Body() dto: CreateAdminUserDto) {
    return this.adminService.createUser(dto);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id') id: string,
    @Body() dto: UpdateAdminUserDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.adminService.updateUser(id, dto, actor.id);
  }

  @Delete('users/:id')
  deleteUser(@Param('id') id: string, @CurrentUser() actor: AuthUser) {
    return this.adminService.deleteUser(id, actor.id);
  }

  @Post('users/:id/password-reset')
  sendPasswordResetCode(@Param('id') id: string) {
    return this.adminService.sendPasswordResetCode(id);
  }

  @Get('playlists')
  listPlaylists() {
    return this.adminService.listPlaylists();
  }

  @Post('playlists')
  createPlaylist(@Body() dto: CreateAdminPlaylistDto) {
    return this.adminService.createPlaylist(dto);
  }

  @Patch('playlists/:id')
  updatePlaylist(@Param('id') id: string, @Body() dto: UpdateAdminPlaylistDto) {
    return this.adminService.updatePlaylist(id, dto);
  }

  @Delete('playlists/:id')
  deletePlaylist(@Param('id') id: string) {
    return this.adminService.deletePlaylist(id);
  }
}
