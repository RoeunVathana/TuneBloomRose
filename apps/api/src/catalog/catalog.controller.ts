import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CatalogService } from './catalog.service';

@Controller()
@UseGuards(OptionalJwtAuthGuard)
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('home')
  getHome(@CurrentUser() user?: AuthUser) {
    return this.catalogService.getHomeFeed(user?.id);
  }

  @Get('songs')
  listSongs(
    @Query('genre') genre?: string,
    @Query('artistId') artistId?: string,
    @Query('albumId') albumId?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.catalogService.listSongs({ genre, artistId, albumId, limit, offset }, user?.id);
  }

  @Get('songs/:id')
  getSong(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    return this.catalogService.getSongById(id, user?.id);
  }

  @Get('songs/:id/stream')
  getStreamUrl(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    return this.catalogService.getSignedStreamUrl(id, user?.id);
  }

  @Get('artists')
  listArtists() {
    return this.catalogService.listArtists();
  }

  @Get('artists/:idOrSlug')
  getArtist(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user?: AuthUser) {
    return this.catalogService.getArtistById(idOrSlug, user?.id);
  }

  @Get('albums')
  listAlbums() {
    return this.catalogService.listAlbums();
  }

  @Get('albums/:idOrSlug')
  getAlbum(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user?: AuthUser) {
    return this.catalogService.getAlbumById(idOrSlug, user?.id);
  }

  @Get('genres')
  listGenres() {
    return this.catalogService.listGenres();
  }

  @Get('genres/:slug')
  getGenre(@Param('slug') slug: string, @CurrentUser() user?: AuthUser) {
    return this.catalogService.getGenreBySlug(slug, user?.id);
  }

  @Get('search')
  search(@Query('q') q = '', @CurrentUser() user?: AuthUser) {
    return this.catalogService.search(q, user?.id);
  }
}
