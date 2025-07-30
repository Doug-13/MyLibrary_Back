import { Model, Types } from 'mongoose';
import { CreateBooksDTO } from './dto/books.dto';
import { Book } from './schema/books.schema';
import { LoansService } from '../loans/loans.service';
export declare class BooksService {
    private readonly bookModel;
    private readonly loansService;
    constructor(bookModel: Model<Book>, loansService: LoansService);
    findAll(): Promise<Book[]>;
    findByFirebaseId(firebaseId: string): Promise<(import("mongoose").Document<unknown, {}, Book, {}> & Book & {
        _id: Types.ObjectId;
    } & {
        __v: number;
    })[]>;
    getBooksByUserId(userId: string): Promise<Book[]>;
    findByUserId(userId: string): Promise<Book[]>;
    findUserBooksWithLoans(userId: string): Promise<any[]>;
    findLoanedBooksByUser(userId: string): Promise<any[]>;
    findBookWithLoans(bookId: string): Promise<any>;
    findPublicBooks(ownerId: string): Promise<Book[]>;
    findOne(id: string): Promise<Book>;
    createBook(createBooksDTO: CreateBooksDTO): Promise<Book>;
    getAllBooks(): Promise<Book[]>;
    getBooksByOwnerId(owner_id: string): Promise<Book[]>;
    updateBook(id: string, updateBookDTO: CreateBooksDTO): Promise<Book>;
    getGenresByOwnerId(owner_id: string): Promise<string[]>;
    findBooksByIds(bookIds: string[]): Promise<Book[]>;
    findLoanedBooks(): Promise<Book[]>;
    deleteBook(id: string): Promise<Book>;
}
