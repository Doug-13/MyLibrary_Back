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
exports.BooksController = void 0;
const common_1 = require("@nestjs/common");
const books_service_1 = require("./books.service");
const books_dto_1 = require("./dto/books.dto");
let BooksController = class BooksController {
    constructor(booksService) {
        this.booksService = booksService;
    }
    async getAllBooks() {
        try {
            return await this.booksService.findAll();
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Failed to retrieve all books');
        }
    }
    async createBook(createBooksDTO) {
        try {
            const book = await this.booksService.createBook(createBooksDTO);
            return book;
        }
        catch (error) {
            console.error('Erro ao cadastrar o livro:', error);
            throw new common_1.HttpException('Erro ao cadastrar o livro.', common_1.HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
    async getLoanedBooksByUser(userId) {
        try {
            const loanedBooks = await this.booksService.findLoanedBooksByUser(userId);
            return loanedBooks;
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Erro ao recuperar livros emprestados pelo usuário');
        }
    }
    async getBooksByUserId(userId) {
        try {
            const books = await this.booksService.findByUserId(userId);
            return books;
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Failed to retrieve books');
        }
    }
    async getUserBooksWithLoans(userId) {
        try {
            const booksWithLoans = await this.booksService.findUserBooksWithLoans(userId);
            return booksWithLoans;
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Erro ao recuperar livros e empréstimos do usuário');
        }
    }
    async getBookById(id) {
        return this.booksService.findOne(id);
    }
    async getGenresByOwnerId(owner_id) {
        const genres = await this.booksService.getGenresByOwnerId(owner_id);
        return genres.filter(genre => genre && genre.trim() !== '');
    }
    async getPublicBooks(owner_id) {
        try {
            const books = await this.booksService.findPublicBooks(owner_id);
            return books;
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Failed to retrieve public books');
        }
    }
    async getBooksByOwnerId(owner_id) {
        return this.booksService.getBooksByOwnerId(owner_id);
    }
    async getBookWithLoans(id) {
        try {
            return await this.booksService.findBookWithLoans(id);
        }
        catch (error) {
            throw new common_1.InternalServerErrorException('Failed to retrieve book with loans');
        }
    }
    async updateBook(id, updateBookDTO) {
        return this.booksService.updateBook(id, updateBookDTO);
    }
    async deleteBook(id) {
        return this.booksService.deleteBook(id);
    }
};
exports.BooksController = BooksController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getAllBooks", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [books_dto_1.CreateBooksDTO]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "createBook", null);
__decorate([
    (0, common_1.Get)(':userId/loaned/active'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getLoanedBooksByUser", null);
__decorate([
    (0, common_1.Get)(':userId'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getBooksByUserId", null);
__decorate([
    (0, common_1.Get)(':userId/with-loans'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getUserBooksWithLoans", null);
__decorate([
    (0, common_1.Get)(':id/book'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getBookById", null);
__decorate([
    (0, common_1.Get)(':owner_id/genres'),
    __param(0, (0, common_1.Param)('owner_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getGenresByOwnerId", null);
__decorate([
    (0, common_1.Get)('public/:owner_id'),
    __param(0, (0, common_1.Param)('owner_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getPublicBooks", null);
__decorate([
    (0, common_1.Get)(':owner_id'),
    __param(0, (0, common_1.Param)('owner_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getBooksByOwnerId", null);
__decorate([
    (0, common_1.Get)(':id/loans'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "getBookWithLoans", null);
__decorate([
    (0, common_1.Put)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, books_dto_1.CreateBooksDTO]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "updateBook", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "deleteBook", null);
exports.BooksController = BooksController = __decorate([
    (0, common_1.Controller)('books'),
    __metadata("design:paramtypes", [books_service_1.BooksService])
], BooksController);
//# sourceMappingURL=books.controller.js.map