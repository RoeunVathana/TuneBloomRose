import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AddPlaylistSongDto, CreatePlaylistDto, UpdatePlaylistDto } from './dto/playlist.dto';
import { LibraryService } from './library.service';

@Controller('library')
@UseGuards(JwtAuthGuard)
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('favorites')
  listFavorites(@CurrentUser() user: AuthUser) {
    return this.libraryService.listFavorites(user.id);
  }

  @Post('favorites/:songId/toggle')
  toggleFavorite(@CurrentUser() user: AuthUser, @Param('songId') songId: string) {
    return this.libraryService.toggleFavorite(user.id, songId);
  }

  @Get('playlists')
  listPlaylists(@CurrentUser() user: AuthUser) {
    return this.libraryService.listPlaylists(user.id);
  }

  @Post('playlists')
  createPlaylist(@CurrentUser() user: AuthUser, @Body() dto: CreatePlaylistDto) {
    return this.libraryService.createPlaylist(user.id, dto);
  }

  @Get('playlists/:id')
  getPlaylist(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.libraryService.getPlaylist(user.id, id);
  }

  @Patch('playlists/:id')
  updatePlaylist(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdatePlaylistDto,
  ) {
    return this.libraryService.updatePlaylist(user.id, id, dto);
  }

  @Delete('playlists/:id')
  deletePlaylist(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.libraryService.deletePlaylist(user.id, id);
  }

  @Post('playlists/:id/songs')
  addSong(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AddPlaylistSongDto,
  ) {
    return this.libraryService.addSongToPlaylist(user.id, id, dto.songId);
  }

  @Delete('playlists/:id/songs/:songId')
  removeSong(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('songId') songId: string,
  ) {
    return this.libraryService.removeSongFromPlaylist(user.id, id, songId);
  }

  @Get('history')
  getHistory(@CurrentUser() user: AuthUser) {
    return this.libraryService.getPlayHistory(user.id);
  }
}
