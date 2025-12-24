import { Injectable, NotFoundException } from '@nestjs/common';
import { InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateBooksDTO } from './dto/books.dto';
import { Book } from './schema/books.schema';
import { LoansService } from '../loans/loans.service';

@Injectable()
export class BooksService {
  constructor(
    @InjectModel(Book.name) private readonly bookModel: Model<Book>,
    private readonly loansService: LoansService,
  ) { }

  // Método para buscar todos os livros
  async findAll(): Promise<Book[]> {
    return this.bookModel.find().exec();
  }

  async findByFirebaseId(firebaseId: string) {
    return this.bookModel.find({ firebaseId }).exec();
  }

  async getBooksByUserId(userId: string): Promise<Book[]> {
    try {
      console.log(`Buscando livros para o usuário com ID: ${userId}`);
      const books = await this.bookModel.find({ owner_id: userId }).exec();
      console.log(`Livros encontrados: ${books.length}`);
      return books;
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve books');
    }
  }

  async findByUserId(userId: string): Promise<Book[]> {
    return this.bookModel.find({ owner_id: userId }).exec();
  }

  async findUserBooksWithLoans(userId: string): Promise<any[]> {
    try {
      const userBooks = await this.bookModel.find({ owner_id: userId }).exec();
      if (!userBooks.length) return [];

      const loans = await this.loansService.findAllLoans();

      return userBooks.map(book => {
        const loanDetails = loans.filter(loan => loan.idBook === book._id.toString());
        return { ...book.toObject(), loans: loanDetails };
      });
    } catch (error) {
      console.error('Erro ao buscar livros com empréstimos:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros com empréstimos');
    }
  }

  async getShelvesByOwnerId(owner_id: string): Promise<string[]> {
    const shelves = await this.bookModel.distinct('prateleira', { owner_id });

    const cleaned = (Array.isArray(shelves) ? shelves : [])
      .filter(Boolean)
      .map((s) => String(s).trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      // remove duplicados ignorando maiúsc/minúsc
      .filter((s, i, arr) => arr.findIndex(x => x.toLowerCase() === s.toLowerCase()) === i)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));

    return cleaned;
  }

  async findLoanedBooksByUser(userId: string): Promise<any[]> {
    try {
      console.log(`Buscando livros emprestados para o usuário: ${userId}`);
      const loanedBooks = await this.bookModel.find({
        $and: [
          { status: 'active' },
          { $or: [{ owner_id: userId }, { requester_id: userId }] },
        ],
      }).exec();

      console.log(`Livros encontrados: ${JSON.stringify(loanedBooks)}`);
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
    if (!book) {
      throw new NotFoundException(`Book with ID ${bookId} not found`);
    }

    const loans = await this.loansService.findAllLoans();
    const bookLoans = loans.filter(loan => loan.idBook === bookId);

    return { book, loans: bookLoans };
  }

  async findPublicBooks(ownerId: string): Promise<Book[]> {
    return this.bookModel.find({ visibility: 'public', owner_id: ownerId }).exec();
  }

  async findOne(id: string): Promise<Book> {
    console.log(`Searching for book with ID: ${id}`);
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException(`Invalid ID format: ${id}`);
    }
    const book = await this.bookModel.findById(id).exec();
    if (!book) {
      throw new NotFoundException(`Book with ID ${id} not found`);
    }
    return book;
  }

  async createBook(createBooksDTO: CreateBooksDTO): Promise<Book> {
    const bookId = `book-${Date.now()}`;
    const newBook = new this.bookModel({
      ...createBooksDTO,
      book_id: bookId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return newBook.save();
  }

  // (Opcional / duplicado do findAll) — manter por compatibilidade
  async getAllBooks(): Promise<Book[]> {
    return this.bookModel.find().exec();
  }

  async getBooksByOwnerId(owner_id: string): Promise<Book[]> {
    const books = await this.bookModel.find({ owner_id }).sort({ genre: 1 }).exec();
    if (!books || books.length === 0) {
      throw new NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
    }
    const validBooks = books.filter(book => book.owner_id !== null && book.owner_id !== undefined);
    return validBooks;
  }

  async updateBook(id: string, updateBookDTO: CreateBooksDTO): Promise<Book> {
    const updatedBook = await this.bookModel.findByIdAndUpdate(id, updateBookDTO, { new: true });
    if (!updatedBook) {
      throw new NotFoundException(`Livro com ID ${id} não encontrado`);
    }
    return updatedBook;
  }

  async getGenresByOwnerId(owner_id: string): Promise<string[]> {
    const books = await this.bookModel.find({ owner_id }).exec();
    if (!books || books.length === 0) {
      throw new NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
    }
    const genres = books
      .map(book => book.genre)
      .filter(genre => genre && genre.trim() !== '');
    return [...new Set(genres)];
  }

  async findBooksByIds(bookIds: string[]): Promise<Book[]> {
    if (!bookIds.length) return [];
    return this.bookModel.find({ _id: { $in: bookIds } }).exec();
  }

  async findLoanedBooks(): Promise<Book[]> {
    try {
      const loans = await this.loansService.findAllLoans();
      const loanedBookIds = loans.map(loan => loan.idBook);
      if (loanedBookIds.length === 0) return [];
      return this.bookModel.find({ _id: { $in: loanedBookIds } }).exec();
    } catch (error) {
      console.error('Erro ao buscar livros emprestados:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados');
    }
  }

  async deleteBook(id: string): Promise<Book> {
    const deletedBook = await this.bookModel.findByIdAndDelete(id).exec();
    if (!deletedBook) {
      throw new NotFoundException(`Livro com ID ${id} não encontrado`);
    }
    return deletedBook;
  }
}

