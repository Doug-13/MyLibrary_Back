import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  ReadingJournal,
  ReadingJournalDocument,
} from './schema/reading-journal.schema';
import { CreateJournalEntryDto } from './dto/CreateJournalEntryDto';
import { UpdateVisibilityDto } from './dto/UpdateVisibilityDto';

@Injectable()   
export class ReadingJournalService {
  constructor(
    @InjectModel(ReadingJournal.name)
    private readonly journalModel: Model<ReadingJournalDocument>,
  ) {}

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private assertValidObjectId(id: string, label = 'ID') {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`${label} inválido: ${id}`);
    }
  }

  private async findEntryOrThrow(
    bookId: string,
    entryId: string,
  ): Promise<ReadingJournalDocument> {
    this.assertValidObjectId(entryId, 'entryId');

    const entry = await this.journalModel.findOne({
      _id: entryId,
      bookId: new Types.ObjectId(bookId),
    });

    if (!entry) {
      throw new NotFoundException(
        `Entrada ${entryId} não encontrada para o livro ${bookId}`,
      );
    }

    return entry;
  }

  // ─── GET /reading-journal/:bookId ─────────────────────────────────────────
  /**
   * Retorna todas as entradas do livro pertencentes ao userId.
   * A filtragem por userId garante que entradas de outros usuários
   * (caso o modelo seja compartilhado no futuro) não apareçam.
   */
  async findByBook(
    bookId: string,
    userId: string,
  ): Promise<ReadingJournalDocument[]> {
    this.assertValidObjectId(bookId, 'bookId');

    return this.journalModel
      .find({ bookId: new Types.ObjectId(bookId), userId })
      .sort({ createdAt: -1 })
      .exec();
  }

  // ─── POST /reading-journal/:bookId ────────────────────────────────────────
  async create(
    bookId: string,
    userId: string,
    dto: CreateJournalEntryDto,
  ): Promise<ReadingJournalDocument> {
    this.assertValidObjectId(bookId, 'bookId');

    const entry = new this.journalModel({
      bookId: new Types.ObjectId(bookId),
      userId,
      type: dto.type,
      visibility: dto.visibility ?? 'public',
      content: dto.content.trim(),
      page: dto.page ?? null,
    });

    return entry.save();
  }

  // ─── PATCH /reading-journal/:bookId/:id/visibility ────────────────────────
  async updateVisibility(
    bookId: string,
    entryId: string,
    userId: string,
    dto: UpdateVisibilityDto,
  ): Promise<ReadingJournalDocument> {
    const entry = await this.findEntryOrThrow(bookId, entryId);

    if (entry.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para alterar esta entrada',
      );
    }

    entry.visibility = dto.visibility;
    return entry.save();
  }

  // ─── DELETE /reading-journal/:bookId/:id ──────────────────────────────────
  async remove(
    bookId: string,
    entryId: string,
    userId: string,
  ): Promise<{ deleted: boolean; id: string }> {
    const entry = await this.findEntryOrThrow(bookId, entryId);

    if (entry.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para remover esta entrada',
      );
    }

    await entry.deleteOne();
    return { deleted: true, id: entryId };
  }

  // ─── Método auxiliar: entradas públicas de um livro (uso futuro / FriendsProfile) ──
  async findPublicByBook(bookId: string): Promise<ReadingJournalDocument[]> {
    this.assertValidObjectId(bookId, 'bookId');

    return this.journalModel
      .find({ bookId: new Types.ObjectId(bookId), visibility: 'public' })
      .sort({ createdAt: -1 })
      .exec();
  }
}