import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Users, UserSchema } from './schema/users.schema';
import { UserService } from './users.service';
import { UserController } from './users.controller';
import { AccountService } from './account.service';
import { StorageModule } from '../storage/storage.module';

import { ConnectionsModule } from '../connections/connections.module';
import { BooksModule } from '../books/books.module';

// ✅ ADICIONE ESTES IMPORTS
import { Connections, ConnectionsSchema } from '../connections/schema/connections.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Users.name, schema: UserSchema },
      // ✅ AGORA o UserService consegue injetar ConnectionsModel
      { name: Connections.name, schema: ConnectionsSchema },
    ]),

    forwardRef(() => ConnectionsModule),
    BooksModule,
    StorageModule,
  ],
  controllers: [UserController],
  providers: [UserService, AccountService],
  exports: [
    UserService,
    // ✅ exporte o mesmo MongooseModule.forFeature (com os dois models)
    MongooseModule.forFeature([
      { name: Users.name, schema: UserSchema },
      { name: Connections.name, schema: ConnectionsSchema },
    ]),
  ],
})
export class UsersModule {}
