import { Controller, Get, Post, Put, Delete, Body, Param, HttpException, HttpStatus, InternalServerErrorException } from '@nestjs/common';
import { BooksService } from './books.service';
import { CreateBooksDTO } from './dto/books.dto';
import { Book } from './schema/books.schema';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) { }

  /** 🔹 NOVA ROTA: retorna todos os livros (GET /books) */
  @Get()
  async getAllBooks(): Promise<Book[]> {
    try {
      return await this.booksService.findAll();
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve all books');
    }
  }

  @Get(':owner_id/shelves')
  async getShelvesByOwnerId(@Param('owner_id') owner_id: string): Promise<string[]> {
    return this.booksService.getShelvesByOwnerId(owner_id);
  }

  // Rota para criar um novo livro
  @Post()
  async createBook(@Body() createBooksDTO: CreateBooksDTO): Promise<Book> {
    try {
      const book = await this.booksService.createBook(createBooksDTO);
      return book;
    } catch (error) {
      console.error('Erro ao cadastrar o livro:', error);
      throw new HttpException('Erro ao cadastrar o livro.', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get(':userId/loaned/active')
  async getLoanedBooksByUser(@Param('userId') userId: string): Promise<any[]> {
    try {
      const loanedBooks = await this.booksService.findLoanedBooksByUser(userId);
      return loanedBooks;
    } catch (error) {
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados pelo usuário');
    }
  }

  // Rota para buscar todos os livros por usuário
  @Get(':userId')
  async getBooksByUserId(@Param('userId') userId: string): Promise<Book[]> {
    try {
      const books = await this.booksService.findByUserId(userId);
      return books; // retorna array vazio se não houver
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve books');
    }
  }

  @Get(':userId/with-loans')
  async getUserBooksWithLoans(@Param('userId') userId: string): Promise<any[]> {
    try {
      const booksWithLoans = await this.booksService.findUserBooksWithLoans(userId);
      return booksWithLoans;
    } catch (error) {
      throw new InternalServerErrorException('Erro ao recuperar livros e empréstimos do usuário');
    }
  }

  // Rota para buscar um livro único pelo ID
  @Get(':id/book')
  async getBookById(@Param('id') id: string): Promise<Book> {
    return this.booksService.findOne(id);
  }

  @Get(':owner_id/genres')
  async getGenresByOwnerId(@Param('owner_id') owner_id: string): Promise<string[]> {
    const genres = await this.booksService.getGenresByOwnerId(owner_id);
    return genres.filter(genre => genre && genre.trim() !== '');
  }

  @Get('public/:owner_id')
  async getPublicBooks(@Param('owner_id') owner_id: string): Promise<Book[]> {
    try {
      const books = await this.booksService.findPublicBooks(owner_id);
      return books;
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve public books');
    }
  }

  // Rota para buscar livros pelo owner_id
  @Get(':owner_id')
  async getBooksByOwnerId(@Param('owner_id') owner_id: string): Promise<Book[]> {
    return this.booksService.getBooksByOwnerId(owner_id);
  }

  @Get(':id/loans')
  async getBookWithLoans(@Param('id') id: string): Promise<any> {
    try {
      return await this.booksService.findBookWithLoans(id);
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve book with loans');
    }
  }

  // Rota para atualizar um livro pelo ID
  @Put(':id')
  async updateBook(
    @Param('id') id: string,
    @Body() updateBookDTO: CreateBooksDTO,
  ): Promise<Book> {
    return this.booksService.updateBook(id, updateBookDTO);
  }

  // Rota para deletar um livro pelo ID
  @Delete(':id')
  async deleteBook(@Param('id') id: string): Promise<Book> {
    return this.booksService.deleteBook(id);
  }
}
