import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Loan, LoanDocument } from './schemas/loan.schema/loan.schema';

@Injectable()
export class LoansService {
  constructor(
    @InjectModel(Loan.name) private readonly loanModel: Model<Loan>,  // Inject the Loan model
  ) {}

  async createLoan(data: Partial<Loan>): Promise<Loan> {
    const newLoan = new this.loanModel(data);
    return newLoan.save();
  }

  async findAllLoans(): Promise<Loan[]> {
    return this.loanModel.find().exec();
  }

  async findLoanById(id: string): Promise<Loan> {
    const loan = await this.loanModel.findById(id).exec();
    if (!loan) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }
    return loan;
  }

  async updateLoan(id: string, data: Partial<Loan>): Promise<Loan> {
    const updatedLoan = await this.loanModel.findByIdAndUpdate(id, data, { new: true }).exec();
    if (!updatedLoan) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }
    return updatedLoan;
  }

  async deleteLoan(id: string): Promise<void> {
    const result = await this.loanModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }
  }
}
