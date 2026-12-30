import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RecommendationsModule } from '../recommendations/recommendations.module';
import { Users, UserSchema } from '../user/schema/users.schema';
import { LibrariesController } from './libraries.controller';
import { LibrariesService } from './libraries.service';
import { LibraryAccessGuard } from './library-access.guard';
import {
  Library, LibraryCopy, LibraryCopySchema, LibraryLoan, LibraryLoanSchema, LibraryMember,
  LibraryMemberSchema, LibraryReader, LibraryReaderSchema, LibrarySchema, LibraryTitle, LibraryTitleSchema,
} from './schemas/library.schemas';

@Module({
  imports: [
    RecommendationsModule,
    MongooseModule.forFeature([
      { name: Users.name, schema: UserSchema },
      { name: Library.name, schema: LibrarySchema },
      { name: LibraryMember.name, schema: LibraryMemberSchema },
      { name: LibraryTitle.name, schema: LibraryTitleSchema },
      { name: LibraryCopy.name, schema: LibraryCopySchema },
      { name: LibraryReader.name, schema: LibraryReaderSchema },
      { name: LibraryLoan.name, schema: LibraryLoanSchema },
    ]),
  ],
  controllers: [LibrariesController],
  providers: [LibrariesService, LibraryAccessGuard],
})
export class LibrariesModule {}
