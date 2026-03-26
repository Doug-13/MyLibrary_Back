import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ReadingJournalService } from './readingjournal.service';
import { CreateJournalEntryDto } from './dto/CreateJournalEntryDto';
import { UpdateVisibilityDto } from './dto/UpdateVisibilityDto';



// ─────────────────────────────────────────────────────────────────────────────
// Quando o JWT estiver pronto, adicione em cada rota:
//   @UseGuards(JwtAuthGuard)
// e remova o fallback de header abaixo.
// Durante o desenvolvimento, envie o header:  x-user-id: <mongoId>
// ─────────────────────────────────────────────────────────────────────────────

@Controller('reading-journal')
export class ReadingJournalController {
  constructor(private readonly journalService: ReadingJournalService) {}

  private resolveUserId(req: any): string {
    return req.user?.userId ?? req.user?.sub ?? req.headers['x-user-id'] ?? '';
  }

  // ── GET /reading-journal/public/:bookId ─────────────────────────────────
  // ⚠️  DEVE vir ANTES de qualquer rota com :bookId como primeiro segmento,
  //     caso contrário o NestJS interpretaria "public" como um bookId.
  /**
   * Retorna apenas as entradas com visibility = 'public' de um livro.
   * Usado em FriendsProfile / perfil de amigos — não exige autenticação.
   */
  @Get('public/:bookId')
  async findPublic(@Param('bookId') bookId: string) {
    return this.journalService.findPublicByBook(bookId);
  }

  // ── GET /reading-journal/:bookId ────────────────────────────────────────
  /**
   * Retorna todas as entradas (públicas + privadas) do usuário logado
   * para um livro. Ordenadas da mais recente para a mais antiga.
   */
  @Get(':bookId')
  async findAll(@Param('bookId') bookId: string, @Request() req: any) {
    const userId = this.resolveUserId(req);
    return this.journalService.findByBook(bookId, userId);
  }

  // ── POST /reading-journal/:bookId ───────────────────────────────────────
  /**
   * Cria uma nova entrada no diário de leitura.
   * Body: { type, visibility, content, page? }
   */
  @Post(':bookId')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('bookId') bookId: string,
    @Body() dto: CreateJournalEntryDto,
    @Request() req: any,
  ) {
    const userId = this.resolveUserId(req);
    return this.journalService.create(bookId, userId, dto);
  }

  // ── PATCH /reading-journal/:bookId/:id/visibility ───────────────────────
  /**
   * Alterna a visibilidade (public ↔ private) de uma entrada específica.
   * Body: { visibility: 'public' | 'private' }
   */
  @Patch(':bookId/:id/visibility')
  async updateVisibility(
    @Param('bookId') bookId: string,
    @Param('id') id: string,
    @Body() dto: UpdateVisibilityDto,
    @Request() req: any,
  ) {
    const userId = this.resolveUserId(req);
    return this.journalService.updateVisibility(bookId, id, userId, dto);
  }

  // ── DELETE /reading-journal/:bookId/:id ─────────────────────────────────
  /**
   * Remove uma entrada do diário.
   * Retorna: { deleted: true, id: string }
   */
  @Delete(':bookId/:id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('bookId') bookId: string,
    @Param('id') id: string,
    @Request() req: any,
  ) {
    const userId = this.resolveUserId(req);
    return this.journalService.remove(bookId, id, userId);
  }
}