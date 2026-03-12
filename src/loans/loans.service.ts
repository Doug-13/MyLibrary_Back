import { Injectable, NotFoundException, forwardRef, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Loan } from './schemas/loan.schema/loan.schema';
import { Book } from '../books/schema/books.schema';
import { GamificationService } from '../gamification/gamification.service';

@Injectable()
export class LoansService {
  constructor(
    @InjectModel(Loan.name) private readonly loanModel: Model<Loan>,
    @InjectModel(Book.name) private readonly bookModel: Model<Book>,
    @Inject(forwardRef(() => GamificationService))
    private readonly gamificationService: GamificationService,
  ) {}

  async createLoan(data: Partial<Loan>): Promise<Loan> {
    const newLoan = new this.loanModel(data);
    const savedLoan = await newLoan.save();

    const book = await this.bookModel.findById(savedLoan.idBook).exec();
    if (book?.owner_id) {
      await this.gamificationService.rebuildUserStats(book.owner_id);
    }

    return savedLoan;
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

    const book = await this.bookModel.findById(updatedLoan.idBook).exec();
    if (book?.owner_id) {
      await this.gamificationService.rebuildUserStats(book.owner_id);
    }

    return updatedLoan;
  }

  async deleteLoan(id: string): Promise<void> {
    const loan = await this.loanModel.findById(id).exec();
    if (!loan) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }

    const book = await this.bookModel.findById(loan.idBook).exec();
    const ownerId = book?.owner_id;

    const result = await this.loanModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException(`Loan with ID ${id} not found`);
    }

    if (ownerId) {
      await this.gamificationService.rebuildUserStats(ownerId);
    }
  }
}