import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';
import { Loan, LoanSchema } from './schemas/loan.schema/loan.schema';
import { Book, BookSchema } from '../books/schema/books.schema';
import { GamificationModule } from '../gamification/gamification.module';
import { BooksModule } from '../books/books.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Loan.name, schema: LoanSchema },
      { name: Book.name, schema: BookSchema },
    ]),
    forwardRef(() => BooksModule),
    forwardRef(() => GamificationModule),
  ],
  controllers: [LoansController],
  providers: [LoansService],
  exports: [LoansService],
})
export class LoansModule {}