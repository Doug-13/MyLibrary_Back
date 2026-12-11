// src/books/books.controller.ts
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  ForbiddenException,
  Req,
} from '@nestjs/common';
import { AdminOnly } from '../auth/decorators';
import { BooksService } from './books.service';
import { Book } from './schema/books.schema';
import { CreateBooksDTO } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  /** Só o dono do livro pode alterar/excluir (quando o pedido vem autenticado). */
  private async assertOwner(req: any, bookId: string) {
    const me = req.user?.id;
    if (!me) return; // AUTH_MODE=permissive e app antigo sem token
    const book: any = await this.booksService.findOne(bookId);
    if (String(book.owner_id) !== String(me)) {
      throw new ForbiddenException('Este livro não é seu');
    }
  }

  /** GET /books (lista geral: só admin) */
  @AdminOnly()
  @Get()
  async getAllBooks(): Promise<Book[]> {
    try {
      return await this.booksService.findAll();
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve all books');
    }
  }

  /** GET /books/:owner_id/shelves */
  @Get(':owner_id/shelves')
  async getShelvesByOwnerId(@Param('owner_id') owner_id: string): Promise<string[]> {
    return this.booksService.getShelvesByOwnerId(owner_id);
  }

  /** POST /books */
  @Post()
  async createBook(@Body() createBookDto: CreateBooksDTO): Promise<Book> {
    try {
      return await this.booksService.createBook(createBookDto);
    } catch (error) {
      console.error('Erro ao cadastrar o livro:', error);
      throw new HttpException('Erro ao cadastrar o livro.', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /** GET /books/:userId/loaned/active */
  @Get(':userId/loaned/active')
  async getLoanedBooksByUser(@Param('userId') userId: string): Promise<any[]> {
    try {
      return await this.booksService.findLoanedBooksByUser(userId);
    } catch (error) {
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados pelo usuário');
    }
  }

  /** GET /books/:userId */
  @Get(':userId')
  async getBooksByUserId(@Param('userId') userId: string): Promise<Book[]> {
    try {
      return await this.booksService.findByUserId(userId);
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve books');
    }
  }

  /** GET /books/:userId/with-loans */
  @Get(':userId/with-loans')
  async getUserBooksWithLoans(@Param('userId') userId: string): Promise<any[]> {
    try {
      return await this.booksService.findUserBooksWithLoans(userId);
    } catch (error) {
      throw new InternalServerErrorException('Erro ao recuperar livros e empréstimos do usuário');
    }
  }

  /** GET /books/:id/book */
  @Get(':id/book')
  async getBookById(@Param('id') id: string): Promise<Book> {
    return this.booksService.findOne(id);
  }

  /** GET /books/:owner_id/genres */
  @Get(':owner_id/genres')
  async getGenresByOwnerId(@Param('owner_id') owner_id: string): Promise<string[]> {
    const genres = await this.booksService.getGenresByOwnerId(owner_id);
    return genres.filter((genre) => genre && genre.trim() !== '');
  }

  /** GET /books/public/:owner_id */
  @Get('public/:owner_id')
  async getPublicBooks(@Param('owner_id') owner_id: string): Promise<Book[]> {
    try {
      return await this.booksService.findPublicBooks(owner_id);
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve public books');
    }
  }

  /** ✅ Mantém sua intenção, mas sem conflito: GET /books/owner/:owner_id */
  @Get('owner/:owner_id')
  async getBooksByOwnerId(@Param('owner_id') owner_id: string): Promise<Book[]> {
    return this.booksService.getBooksByOwnerId(owner_id);
  }

  /** GET /books/:id/loans */
  @Get(':id/loans')
  async getBookWithLoans(@Param('id') id: string): Promise<any> {
    try {
      return await this.booksService.findBookWithLoans(id);
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve book with loans');
    }
  }

  /** PUT /books/:id */
  @Put(':id')
  async updateBook(
    @Param('id') id: string,
    @Body() updateBookDto: UpdateBookDto,
    @Req() req: any,
  ): Promise<Book> {
    await this.assertOwner(req, id);
    return this.booksService.updateBook(id, updateBookDto);
  }

  /** DELETE /books/:id */
  @Delete(':id')
  async deleteBook(@Param('id') id: string, @Req() req: any): Promise<Book> {
    await this.assertOwner(req, id);
    return this.booksService.deleteBook(id);
  }
}
