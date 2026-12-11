import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  InternalServerErrorException,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { AdminOnly } from '../auth/decorators';
import { LoansService } from './loans.service';
import { Loan } from './schemas/loan.schema/loan.schema';
import { BooksService } from '../books/books.service';
import { Book } from '../books/schema/books.schema';

@Controller('loans')
export class LoansController {
  constructor(
    private readonly loansService: LoansService,
    private readonly booksService: BooksService,  // Serviço para buscar os livros
  ) { }

  /** Só o dono do livro pode registrar/alterar/excluir empréstimos dele. */
  private async assertBookOwner(req: any, bookId?: string) {
    const me = req.user?.id;
    if (!me) return; // AUTH_MODE=permissive e app antigo sem token
    if (!bookId) throw new ForbiddenException('Livro não informado');
    const book: any = await this.booksService.findOne(String(bookId));
    if (String(book.owner_id) !== String(me)) {
      throw new ForbiddenException('Este livro não é seu');
    }
  }

  private async assertLoanOwner(req: any, loanId: string) {
    if (!req.user?.id) return;
    const loan = await this.loansService.findLoanById(loanId);
    await this.assertBookOwner(req, loan.idBook);
  }

  @Post()
  async createLoan(@Body() data: Partial<Loan>, @Req() req: any): Promise<Loan> {
    await this.assertBookOwner(req, data?.idBook);
    return this.loansService.createLoan(data);
  }

  @AdminOnly()
  @Get()
  async findAllLoans(): Promise<Loan[]> {
    return this.loansService.findAllLoans();
  }

  @Get(':userId')
  async findLoanById(@Param('userId') userId: string): Promise<Loan> {
    return this.loansService.findLoanById(userId);
  }

  @Patch(':id')
  async updateLoan(@Param('id') id: string, @Body() data: Partial<Loan>, @Req() req: any): Promise<Loan> {
    await this.assertLoanOwner(req, id);
    return this.loansService.updateLoan(id, data);
  }

  @Delete(':id')
  async deleteLoan(@Param('id') id: string, @Req() req: any): Promise<void> {
    await this.assertLoanOwner(req, id);
    return this.loansService.deleteLoan(id);
  }

  // Nova rota para retornar todos os livros emprestados
  @AdminOnly()
  @Get('books/loaned')
  async getAllLoanedBooks(): Promise<Book[]> {
    try {
      const loans = await this.loansService.findAllLoans();
      if (!loans.length) {
        return []; // Retorna um array vazio se não houver empréstimos
      }
      const loanedBooksIds = loans.map(loan => loan.idBook); // Extrai os IDs dos livros emprestados
      const loanedBooks = await this.booksService.findBooksByIds(loanedBooksIds); // Busca os livros
      return loanedBooks;
    } catch (error) {
      console.error('Erro ao recuperar livros emprestados:', error);
      throw new InternalServerErrorException('Erro ao recuperar livros emprestados');
    }
  }
}
