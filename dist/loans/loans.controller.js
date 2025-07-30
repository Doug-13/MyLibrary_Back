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
exports.LoansController = void 0;
const common_1 = require("@nestjs/common");
const loans_service_1 = require("./loans.service");
const books_service_1 = require("../books/books.service");
let LoansController = class LoansController {
    constructor(loansService, booksService) {
        this.loansService = loansService;
        this.booksService = booksService;
    }
    async createLoan(data) {
        return this.loansService.createLoan(data);
    }
    async findAllLoans() {
        return this.loansService.findAllLoans();
    }
    async findLoanById(userId) {
        return this.loansService.findLoanById(userId);
    }
    async updateLoan(id, data) {
        return this.loansService.updateLoan(id, data);
    }
    async deleteLoan(id) {
        return this.loansService.deleteLoan(id);
    }
    async getAllLoanedBooks() {
        try {
            const loans = await this.loansService.findAllLoans();
            if (!loans.length) {
                return [];
            }
            const loanedBooksIds = loans.map(loan => loan.idBook);
            const loanedBooks = await this.booksService.findBooksByIds(loanedBooksIds);
            return loanedBooks;
        }
        catch (error) {
            console.error('Erro ao recuperar livros emprestados:', error);
            throw new common_1.InternalServerErrorException('Erro ao recuperar livros emprestados');
        }
    }
};
exports.LoansController = LoansController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "createLoan", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "findAllLoans", null);
__decorate([
    (0, common_1.Get)(':userId'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "findLoanById", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "updateLoan", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "deleteLoan", null);
__decorate([
    (0, common_1.Get)('books/loaned'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LoansController.prototype, "getAllLoanedBooks", null);
exports.LoansController = LoansController = __decorate([
    (0, common_1.Controller)('loans'),
    __metadata("design:paramtypes", [loans_service_1.LoansService,
        books_service_1.BooksService])
], LoansController);
//# sourceMappingURL=loans.controller.js.map