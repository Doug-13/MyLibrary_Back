import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LoansService } from './loans.service';
import { Loan, LoanSchema } from './schemas/loan.schema/loan.schema';  // Ensure correct path to your schema

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Loan.name, schema: LoanSchema }]),  // Register the Loan model here
  ],
  providers: [LoansService],
  exports: [LoansService],
})
export class LoansModule {}
