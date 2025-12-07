import { BooksService } from './books.service';
import { CreateBooksDTO } from './dto/books.dto';
import { Book } from './schema/books.schema';
export declare class BooksController {
    private readonly booksService;
    constructor(booksService: BooksService);
    getAllBooks(): Promise<Book[]>;
    createBook(createBooksDTO: CreateBooksDTO): Promise<Book>;
    getLoanedBooksByUser(userId: string): Promise<any[]>;
    getBooksByUserId(userId: string): Promise<Book[]>;
    getUserBooksWithLoans(userId: string): Promise<any[]>;
    getBookById(id: string): Promise<Book>;
    getGenresByOwnerId(owner_id: string): Promise<string[]>;
    getPublicBooks(owner_id: string): Promise<Book[]>;
    getBooksByOwnerId(owner_id: string): Promise<Book[]>;
    getBookWithLoans(id: string): Promise<any>;
    updateBook(id: string, updateBookDTO: CreateBooksDTO): Promise<Book>;
    deleteBook(id: string): Promise<Book>;
}
