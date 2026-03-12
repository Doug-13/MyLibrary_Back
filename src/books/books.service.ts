import { Injectable, NotFoundException, InternalServerErrorException, forwardRef, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Book } from './schema/books.schema';
import { LoansService } from '../loans/loans.service';
import { CreateBooksDTO } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { GamificationService } from '../gamification/gamification.service';

type BookFormat = 'physical' | 'pdf';

type PdfFields = {
  book_format?: BookFormat;
  pdf_url?: string;
  pdf_name?: string;
  pdf_size?: number;
  pdf_storage_path?: string;
};

type NormalizedPdfFields = {
  book_format: BookFormat;
  pdf_url: string;
  pdf_name: string;
  pdf_size?: number;
  pdf_storage_path: string;
};

@Injectable()
export class BooksService {
  constructor(
    @InjectModel(Book.name) private readonly bookModel: Model<Book>,
    private readonly loansService: LoansService,
    @Inject(forwardRef(() => GamificationService))
    private readonly gamificationService: GamificationService,
  ) {}

  async findAll(): Promise<Book[]> {
    return this.bookModel.find().exec();
  }

  async findByUserId(userId: string): Promise<Book[]> {
    return this.bookModel.find({ owner_id: userId }).exec();
  }

  async getBooksByUserId(userId: string): Promise<Book[]> {
    return this.bookModel.find({ owner_id: userId }).exec();
  }

  async findUserBooksWithLoans(userId: string): Promise<any[]> {
    try {
      const userBooks = await this.bookModel.find({ owner_id: userId }).exec();
      if (!userBooks.length) return [];

      const loans = await this.loansService.findAllLoans();

      return userBooks.map((book) => {
        const loanDetails = loans.filter((loan) => loan.idBook === book._id.toString());
        return { ...book.toObject(), loans: loanDetails };
      });
    } catch (error) {
      console.error('Erro ao buscar livros com empréstimos:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros com empréstimos');
    }
  }

  async getShelvesByOwnerId(owner_id: string): Promise<string[]> {
    const shelves = await this.bookModel.distinct('prateleira', { owner_id });

    return (Array.isArray(shelves) ? shelves : [])
      .filter(Boolean)
      .map((s) => String(s).trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  async findLoanedBooksByUser(userId: string): Promise<any[]> {
    try {
      const loanedBooks = await this.bookModel
        .find({
          $and: [{ status: 'active' }, { $or: [{ owner_id: userId }, { requester_id: userId }] }],
        })
        .exec();

      return loanedBooks;
    } catch (error) {
      console.error('Erro ao buscar livros emprestados pelo usuário:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados pelo usuário');
    }
  }

  async findBookWithLoans(bookId: string): Promise<any> {
    if (!Types.ObjectId.isValid(bookId)) {
      throw new NotFoundException(`Invalid book ID format: ${bookId}`);
    }

    const book = await this.bookModel.findById(bookId).exec();
    if (!book) throw new NotFoundException(`Book with ID ${bookId} not found`);

    const loans = await this.loansService.findAllLoans();
    const bookLoans = loans.filter((loan) => loan.idBook === bookId);

    return { book, loans: bookLoans };
  }

  async findPublicBooks(ownerId: string): Promise<Book[]> {
    return this.bookModel.find({ visibility: 'public', owner_id: ownerId }).exec();
  }

  async findOne(id: string): Promise<Book> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException(`Invalid ID format: ${id}`);
    }
    const book = await this.bookModel.findById(id).exec();
    if (!book) throw new NotFoundException(`Book with ID ${id} not found`);
    return book;
  }

  private normalizeFormatFields<T extends PdfFields>(dto: T): T & NormalizedPdfFields {
    const format: BookFormat = (dto.book_format ?? 'physical') as BookFormat;

    if (format === 'physical') {
      return {
        ...dto,
        book_format: 'physical',
        pdf_url: '',
        pdf_name: '',
        pdf_size: undefined,
        pdf_storage_path: '',
      } as T & NormalizedPdfFields;
    }

    const pdfUrl = String(dto.pdf_url ?? '').trim();
    if (!pdfUrl) {
      throw new InternalServerErrorException('pdf_url é obrigatório quando book_format="pdf".');
    }

    return {
      ...dto,
      book_format: 'pdf',
      pdf_url: pdfUrl,
      pdf_name: String(dto.pdf_name ?? '').trim(),
      pdf_size: dto.pdf_size,
      pdf_storage_path: String(dto.pdf_storage_path ?? '').trim(),
    } as T & NormalizedPdfFields;
  }

  async createBook(createBookDto: CreateBooksDTO): Promise<Book> {
    const bookId = `book-${Date.now()}`;
    const normalized = this.normalizeFormatFields(createBookDto);

    const newBook = new this.bookModel({
      ...normalized,
      book_id: bookId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const savedBook = await newBook.save();

    if (savedBook.owner_id) {
      await this.gamificationService.rebuildUserStats(savedBook.owner_id);
    }

    return savedBook;
  }

  async getBooksByOwnerId(owner_id: string): Promise<Book[]> {
    const books = await this.bookModel.find({ owner_id }).sort({ genre: 1 }).exec();

    if (!books || books.length === 0) {
      throw new NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
    }

    return books.filter((book) => book.owner_id != null);
  }

  async updateBook(id: string, updateBookDto: UpdateBookDto): Promise<Book> {
    const hasFormatTouch = Object.prototype.hasOwnProperty.call(updateBookDto, 'book_format');
    const hasPdfTouch =
      Object.prototype.hasOwnProperty.call(updateBookDto, 'pdf_url') ||
      Object.prototype.hasOwnProperty.call(updateBookDto, 'pdf_name') ||
      Object.prototype.hasOwnProperty.call(updateBookDto, 'pdf_size') ||
      Object.prototype.hasOwnProperty.call(updateBookDto, 'pdf_storage_path');

    let payload: any = updateBookDto;

    if (hasFormatTouch || hasPdfTouch) {
      const current = await this.bookModel.findById(id).exec();
      if (!current) throw new NotFoundException(`Livro com ID ${id} não encontrado`);

      const merged = {
        ...current.toObject(),
        ...updateBookDto,
      };

      const normalized = this.normalizeFormatFields(merged);

      payload = {
        ...updateBookDto,
        book_format: normalized.book_format,
        pdf_url: normalized.pdf_url,
        pdf_name: normalized.pdf_name,
        pdf_size: normalized.pdf_size,
        pdf_storage_path: normalized.pdf_storage_path,
      };
    }

    const updatedBook = await this.bookModel.findByIdAndUpdate(id, payload, { new: true }).exec();
    if (!updatedBook) throw new NotFoundException(`Livro com ID ${id} não encontrado`);

    if (updatedBook.owner_id) {
      await this.gamificationService.rebuildUserStats(updatedBook.owner_id);
    }

    return updatedBook;
  }

  async getGenresByOwnerId(owner_id: string): Promise<string[]> {
    const books = await this.bookModel.find({ owner_id }).exec();
    if (!books || books.length === 0) {
      throw new NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
    }

    const genres = books
      .map((b) => b.genre)
      .filter((g): g is string => typeof g === 'string' && g.trim() !== '')
      .map((g) => g.trim());

    return Array.from(new Set(genres));
  }

  async findBooksByIds(bookIds: string[]): Promise<Book[]> {
    if (!bookIds.length) return [];
    return this.bookModel.find({ _id: { $in: bookIds } }).exec();
  }

  async findLoanedBooks(): Promise<Book[]> {
    try {
      const loans = await this.loansService.findAllLoans();
      const loanedBookIds = loans.map((loan) => loan.idBook);
      if (loanedBookIds.length === 0) return [];
      return this.bookModel.find({ _id: { $in: loanedBookIds } }).exec();
    } catch (error) {
      console.error('Erro ao buscar livros emprestados:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados');
    }
  }

  async deleteBook(id: string): Promise<Book> {
    const book = await this.bookModel.findById(id).exec();
    if (!book) throw new NotFoundException(`Livro com ID ${id} não encontrado`);

    const ownerId = book.owner_id;
    const deletedBook = await this.bookModel.findByIdAndDelete(id).exec();
    if (!deletedBook) throw new NotFoundException(`Livro com ID ${id} não encontrado`);

    if (ownerId) {
      await this.gamificationService.rebuildUserStats(ownerId);
    }

    return deletedBook;
  }
}