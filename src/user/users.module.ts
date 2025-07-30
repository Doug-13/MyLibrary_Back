import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Users, UserSchema } from './schema/users.schema';
import { UserService } from './users.service';
import { UserController } from './users.controller';
import { ConnectionsModule } from '../connections/connections.module'; // Import ConnectionsModule
import { BooksModule } from '../books/books.module';
import { forwardRef } from '@nestjs/common';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }]), // Defining the Users model
    forwardRef(() => ConnectionsModule),  // Using forwardRef() to avoid circular dependency
    BooksModule,  // Adding BooksModule to provide BooksService
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [
    UserService,
    MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }]), // Exporting UsersModel
  ],
})
export class UsersModule {}
