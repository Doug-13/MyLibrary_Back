import { Body, Controller, Delete, Get, Param, Patch, Post, InternalServerErrorException } from '@nestjs/common'; // <-- Importação adicionada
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

  @Post()
  async createLoan(@Body() data: Partial<Loan>): Promise<Loan> {
    return this.loansService.createLoan(data);
  }

  @Get()
  async findAllLoans(): Promise<Loan[]> {
    return this.loansService.findAllLoans();
  }

  @Get(':userId')
  async findLoanById(@Param('userId') userId: string): Promise<Loan> {
    return this.loansService.findLoanById(userId);
  }

  @Patch(':id')
  async updateLoan(@Param('id') id: string, @Body() data: Partial<Loan>): Promise<Loan> {
    return this.loansService.updateLoan(id, data);
  }

  @Delete(':id')
  async deleteLoan(@Param('id') id: string): Promise<void> {
    return this.loansService.deleteLoan(id);
  }

  // Nova rota para retornar todos os livros emprestados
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
