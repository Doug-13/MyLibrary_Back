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
exports.LoansService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const loan_schema_1 = require("./schemas/loan.schema/loan.schema");
let LoansService = class LoansService {
    constructor(loanModel) {
        this.loanModel = loanModel;
    }
    async createLoan(data) {
        const newLoan = new this.loanModel(data);
        return newLoan.save();
    }
    async findAllLoans() {
        return this.loanModel.find().exec();
    }
    async findLoanById(id) {
        const loan = await this.loanModel.findById(id).exec();
        if (!loan) {
            throw new common_1.NotFoundException(`Loan with ID ${id} not found`);
        }
        return loan;
    }
    async updateLoan(id, data) {
        const updatedLoan = await this.loanModel.findByIdAndUpdate(id, data, { new: true }).exec();
        if (!updatedLoan) {
            throw new common_1.NotFoundException(`Loan with ID ${id} not found`);
        }
        return updatedLoan;
    }
    async deleteLoan(id) {
        const result = await this.loanModel.findByIdAndDelete(id).exec();
        if (!result) {
            throw new common_1.NotFoundException(`Loan with ID ${id} not found`);
        }
    }
};
exports.LoansService = LoansService;
exports.LoansService = LoansService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(loan_schema_1.Loan.name)),
    __metadata("design:paramtypes", [mongoose_2.Model])
], LoansService);
//# sourceMappingURL=loans.service.js.map