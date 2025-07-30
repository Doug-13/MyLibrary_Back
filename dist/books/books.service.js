"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BooksService = void 0;
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const books_schema_1 = require("./schema/books.schema");
const loans_service_1 = require("../loans/loans.service");
let BooksService = class BooksService {
    constructor(bookModel, loansService) {
        this.bookModel = bookModel;
        this.loansService = loansService;
    }
    async findAll() {
        return this.bookModel.find().exec();
    }
    async findByFirebaseId(firebaseId) {
        return this.bookModel.find({ firebaseId }).exec();
    }
    async getBooksByUserId(userId) {
        try {
            console.log(`Buscando livros para o usuário com ID: ${userId}`);
            const books = await this.bookModel.find({ owner_id: userId }).exec();
            console.log(`Livros encontrados: ${books.length}`);
            return books;
        }
        catch (error) {
            throw new common_2.InternalServerErrorException('Failed to retrieve books');
        }
    }
    async findByUserId(userId) {
        return this.bookModel.find({ owner_id: userId }).exec();
    }
    async findUserBooksWithLoans(userId) {
        try {
            const userBooks = await this.bookModel.find({ owner_id: userId }).exec();
            if (!userBooks.length) {
                return [];
            }
            const bookIds = userBooks.map(book => book._id.toString());
            const loans = await this.loansService.findAllLoans();
            const booksWithLoans = userBooks.map(book => {
                const loanDetails = loans.filter(loan => loan.idBook === book._id.toString());
                return {
                    ...book.toObject(),
                    loans: loanDetails,
                };
            });
            return booksWithLoans;
        }
        catch (error) {
            console.error('Erro ao buscar livros com empréstimos:', error);
            throw new common_2.InternalServerErrorException('Erro ao recuperar livros com empréstimos');
        }
    }
    async findLoanedBooksByUser(userId) {
        try {
            console.log(`Buscando livros emprestados para o usuário: ${userId}`);
            const loanedBooks = await this.bookModel.find({
                $and: [
                    { status: 'active' },
                    {
                        $or: [
                            { owner_id: userId },
                            { requester_id: userId },
                        ],
                    },
                ],
            }).exec();
            console.log(`Livros encontrados: ${JSON.stringify(loanedBooks)}`);
            return loanedBooks;
        }
        catch (error) {
            console.error('Erro ao buscar livros emprestados pelo usuário:', error);
            throw new common_2.InternalServerErrorException('Erro ao recuperar livros emprestados pelo usuário');
        }
    }
    async findBookWithLoans(bookId) {
        if (!mongoose_2.Types.ObjectId.isValid(bookId)) {
            throw new common_1.NotFoundException(`Invalid book ID format: ${bookId}`);
        }
        const book = await this.bookModel.findById(bookId).exec();
        if (!book) {
            throw new common_1.NotFoundException(`Book with ID ${bookId} not found`);
        }
        const loans = await this.loansService.findAllLoans();
        const bookLoans = loans.filter(loan => loan.idBook === bookId);
        return {
            book,
            loans: bookLoans,
        };
    }
    async findPublicBooks(ownerId) {
        return this.bookModel.find({ visibility: 'public', owner_id: ownerId }).exec();
    }
    async findOne(id) {
        console.log(`Searching for book with ID: ${id}`);
        if (!mongoose_2.Types.ObjectId.isValid(id)) {
            throw new common_1.NotFoundException(`Invalid ID format: ${id}`);
        }
        const book = await this.bookModel.findById(id).exec();
        if (!book) {
            throw new common_1.NotFoundException(`Book with ID ${id} not found`);
        }
        return book;
    }
    async createBook(createBooksDTO) {
        const bookId = `book-${Date.now()}`;
        const newBook = new this.bookModel({
            ...createBooksDTO,
            book_id: bookId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        return newBook.save();
    }
    async getAllBooks() {
        return this.bookModel.find().exec();
    }
    async getBooksByOwnerId(owner_id) {
        const books = await this.bookModel.find({ owner_id }).sort({ genre: 1 }).exec();
        if (!books || books.length === 0) {
            throw new common_1.NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
        }
        const validBooks = books.filter(book => book.owner_id !== null && book.owner_id !== undefined);
        return validBooks;
    }
    async updateBook(id, updateBookDTO) {
        const updatedBook = await this.bookModel.findByIdAndUpdate(id, updateBookDTO, {
            new: true,
        });
        if (!updatedBook) {
            throw new common_1.NotFoundException(`Livro com ID ${id} não encontrado`);
        }
        return updatedBook;
    }
    async getGenresByOwnerId(owner_id) {
        const books = await this.bookModel.find({ owner_id }).exec();
        if (!books || books.length === 0) {
            throw new common_1.NotFoundException(`Nenhum livro encontrado para o usuário com ID ${owner_id}`);
        }
        const genres = books
            .map(book => book.genre)
            .filter(genre => genre && genre.trim() !== '');
        return [...new Set(genres)];
    }
    async findBooksByIds(bookIds) {
        if (!bookIds.length) {
            return [];
        }
        return this.bookModel.find({ _id: { $in: bookIds } }).exec();
    }
    async findLoanedBooks() {
        try {
            const loans = await this.loansService.findAllLoans();
            const loanedBookIds = loans.map(loan => loan.idBook);
            if (loanedBookIds.length === 0) {
                return [];
            }
            const loanedBooks = await this.bookModel.find({ _id: { $in: loanedBookIds } }).exec();
            return loanedBooks;
        }
        catch (error) {
            console.error('Erro ao buscar livros emprestados:', error);
            throw new common_2.InternalServerErrorException('Erro ao recuperar livros emprestados');
        }
    }
    async deleteBook(id) {
        const deletedBook = await this.bookModel.findByIdAndDelete(id).exec();
        if (!deletedBook) {
            throw new common_1.NotFoundException(`Livro com ID ${id} não encontrado`);
        }
        return deletedBook;
    }
};
exports.BooksService = BooksService;
exports.BooksService = BooksService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(books_schema_1.Book.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        loans_service_1.LoansService])
], BooksService);
//# sourceMappingURL=books.service.js.map