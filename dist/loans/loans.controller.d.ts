import { LoansService } from './loans.service';
import { Loan } from './schemas/loan.schema/loan.schema';
import { BooksService } from '../books/books.service';
import { Book } from '../books/schema/books.schema';
export declare class LoansController {
    private readonly loansService;
    private readonly booksService;
    constructor(loansService: LoansService, booksService: BooksService);
    createLoan(data: Partial<Loan>): Promise<Loan>;
    findAllLoans(): Promise<Loan[]>;
    findLoanById(userId: string): Promise<Loan>;
    updateLoan(id: string, data: Partial<Loan>): Promise<Loan>;
    deleteLoan(id: string): Promise<void>;
    getAllLoanedBooks(): Promise<Book[]>;
}
