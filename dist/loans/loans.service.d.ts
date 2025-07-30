import { Model } from 'mongoose';
import { Loan } from './schemas/loan.schema/loan.schema';
export declare class LoansService {
    private readonly loanModel;
    constructor(loanModel: Model<Loan>);
    createLoan(data: Partial<Loan>): Promise<Loan>;
    findAllLoans(): Promise<Loan[]>;
    findLoanById(id: string): Promise<Loan>;
    updateLoan(id: string, data: Partial<Loan>): Promise<Loan>;
    deleteLoan(id: string): Promise<void>;
}
