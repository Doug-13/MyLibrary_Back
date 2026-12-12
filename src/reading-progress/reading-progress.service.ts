import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  ReadingProgress,
  ReadingProgressDocument,
} from './schemas/reading-progress.schema';
import { Book, BookDocument } from '../books/schema/books.schema';
import { UpdateReadingProgressDto } from './dto/update-reading-progress.dto';
import { GamificationService } from '../gamification/gamification.service';

@Injectable()
export class ReadingProgressService {
  constructor(
    @InjectModel(ReadingProgress.name)
    private readonly readingProgressModel: Model<ReadingProgressDocument>,

    @InjectModel(Book.name)
    private readonly bookModel: Model<BookDocument>,

    @Inject(forwardRef(() => GamificationService))
    private readonly gamificationService: GamificationService,
  ) {}

  async updateBookReadingProgress(
    bookId: string,
    dto: UpdateReadingProgressDto,
    requesterId?: string,
  ) {
    const book = await this.bookModel.findById(bookId).exec();

    if (!book) {
      throw new NotFoundException('Livro não encontrado.');
    }

    // Com token, só o dono do livro registra progresso (sem token: app antigo, modo permissivo).
    if (requesterId && String(book.owner_id) !== String(requesterId)) {
      throw new ForbiddenException('Este livro não é seu.');
    }

    const oldPage = Number(book.currentPage || 0);
    const newPage = Number(dto.currentPage || 0);
    const totalPages = Number(book.page_count || 0);

    if (newPage < 0) {
      throw new BadRequestException('A página atual não pode ser negativa.');
    }

    if (totalPages > 0 && newPage > totalPages) {
      throw new BadRequestException(
        'A página atual não pode ser maior que o total de páginas do livro.',
      );
    }

    const pagesRead = newPage - oldPage;

    book.currentPage = newPage;

    if (dto.status) {
      book.status = dto.status as any;
    }

    if (dto.readingComment !== undefined) {
      (book as any).readingComment = dto.readingComment;
    }

    if (dto.review !== undefined) {
      (book as any).review = dto.review;
    }

    if (dto.readingStartDate !== undefined) {
      (book as any).readingStartDate = dto.readingStartDate
        ? new Date(dto.readingStartDate)
        : null;
    }

    if (dto.readingEndDate !== undefined) {
      (book as any).readingEndDate = dto.readingEndDate
        ? new Date(dto.readingEndDate)
        : null;
    }

    if (dto.status === 'não lido') {
      book.currentPage = 0;
      (book as any).readingEndDate = null;
    }

    if (dto.status === 'lido' && totalPages > 0 && !book.currentPage) {
      book.currentPage = totalPages;
    }

    const updatedBook = await book.save();

    if (pagesRead > 0) {
      await this.readingProgressModel.create({
        userId: book.owner_id,
        bookId: String(book._id),
        previousPage: oldPage,
        currentPage: newPage,
        pagesRead,
        readAt: new Date(),
        note: dto.readingComment || '',
      });
    }

    if (book.owner_id) {
      await this.gamificationService.rebuildUserStats(book.owner_id);
    }

    return updatedBook;
  }

  async findByBook(bookId: string) {
    return this.readingProgressModel
      .find({ bookId })
      .sort({ readAt: -1, createdAt: -1 })
      .exec();
  }

  async findByUser(userId: string) {
    return this.readingProgressModel
      .find({ userId })
      .sort({ readAt: -1, createdAt: -1 })
      .exec();
  }

  async getTodayPagesByUser(userId: string) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const rows = await this.readingProgressModel.find({
      userId,
      readAt: { $gte: start, $lte: end },
    });

    const totalPages = rows.reduce((sum, item) => sum + Number(item.pagesRead || 0), 0);

    return {
      userId,
      date: start,
      totalPages,
      entries: rows.length,
      logs: rows,
    };
  }
}