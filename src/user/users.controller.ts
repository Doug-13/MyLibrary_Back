
// import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, NotFoundException, InternalServerErrorException } from '@nestjs/common';
// import { UserService } from './users.service';
// import { CreateUserDTO } from './dto/users.dto';
// import { ConnectionsService } from '../connections/connections.service'; // Importa o serviço de conexões
// import { BooksService } from '../books/books.service';


// @Controller('users')
// export class UserController {
//   constructor(
//     private readonly userService: UserService,
//     private readonly connectionsService: ConnectionsService, // Adiciona a injeção aqui
//     private readonly booksService: BooksService,
//   ) { }

//   @Get()
//   async findAll() {
//     return this.userService.findAll();
//   }

//   @Get('firebase/:idFirebase') // ⬅️ nova rota alinhada ao app
//   async findByFirebase(@Param('idFirebase') idFirebase: string) {
//     return this.userService.findByFirebaseIdOrThrow(idFirebase);
//   }

//   @Post('google-login')        // ⬅️ rota idempotente (upsert)
//   async googleLogin(@Body() body: CreateUserDTO) {
//     if (!body?.idFirebase || !body?.nome_completo || !body?.email) {
//       throw new NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
//     }
//     return this.userService.upsertByFirebase(body);
//   }

//   @Get(':userId/friends')
//   async findUserAndFriends(@Param('userId') userId: string) {
//     const user = await this.userService.findById(userId);
//     const followers = await this.connectionsService.getFollowers(userId);
//     const following = await this.connectionsService.getFollowing(userId);

//     // Obter os livros do usuário
//     const books = await this.booksService.getBooksByUserId(userId);

//     return {
//       user, // Dados do usuário
//       books, // Livros do usuário
//       friends: [...followers.map((f) => f.follower), ...following.map((f) => f.following)], // Amigos
//     };
//   }


//   @Get(':idFirebase')
//   async findOne(@Param('idFirebase') idFirebase: string) {
//     console.log('[GET /users/:idFirebase] idFirebase:', idFirebase);
//     return this.userService.findByFirebaseId(idFirebase);
//   }

//   @Get(':userId/first30-with-follow-status')
//   async findFirst30UsersWithFollowStatus(@Param('userId') userId: string) {
//     // Buscar os 30 primeiros usuários
//     const users = await this.userService.findFirst30Users();

//     // Buscar as conexões do usuário atual
//     const followingConnections = await this.connectionsService.getFollowing(userId);

//     // Extrair IDs dos usuários seguidos
//     const followingIds = followingConnections.map((connection) => connection.following._id.toString());

//     // Adicionar o status de "seguindo" aos usuários
//     const usersWithStatus = users.map((user) => ({
//       ...user.toObject(),
//       isFollowing: followingIds.includes((user._id as any).toString()),
//     }));

//     return usersWithStatus;
//   }

//   // @Get(':id/friends') // Alterado para buscar amigos pelo _id
//   // async findUserAndFriends(@Param('id') id: string) {
//   //   const user = await this.userService.findById(id); // Método atualizado
//   //   const followers = await this.connectionsService.getFollowers(id);
//   //   const following = await this.connectionsService.getFollowing(id);

//   //   return {
//   //     user,
//   //     friends: [...followers.map((f) => f.follower), ...following.map((f) => f.following)],
//   //   };
//   // }

//   @Post()
//   async create(@Body() createUserDTO: CreateUserDTO) {
//     return this.userService.create(createUserDTO);
//   }

//   @Patch(':idFirebase')
//   async update(
//     @Param('idFirebase') idFirebase: string,
//     @Body() updateUserDTO: Partial<CreateUserDTO>,
//   ) {
//     return this.userService.update(idFirebase, updateUserDTO);
//   }

//   @Delete(':id')
//   async remove(@Param('id') id: string) {
//     return this.userService.remove(id);
//   }
// }




import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { UserService } from './users.service';
import { ConnectionsService } from '../connections/connections.service'; // Importa o serviço de conexões
import { BooksService } from '../books/books.service';
import { UpdateUserPrefsDTO, CreateUserDTO } from './dto/users.dto';


@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly connectionsService: ConnectionsService, // Adiciona a injeção aqui
    private readonly booksService: BooksService,
  ) { }

  @Get()
  async findAll() {
    return this.userService.findAll();
  }

  @Get('firebase/:idFirebase') // ⬅️ nova rota alinhada ao app
  async findByFirebase(@Param('idFirebase') idFirebase: string) {
    return this.userService.findByFirebaseIdOrThrow(idFirebase);
  }

  @Post('google-login')        // ⬅️ rota idempotente (upsert)
  async googleLogin(@Body() body: CreateUserDTO) {
    if (!body?.idFirebase || !body?.nome_completo || !body?.email) {
      throw new NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
    }
    return this.userService.upsertByFirebase(body);
  }

  @Get(':userId/friends')
  async findUserAndFriends(@Param('userId') userId: string) {
    const user = await this.userService.findById(userId);
    const followers = await this.connectionsService.getFollowers(userId);
    const following = await this.connectionsService.getFollowing(userId);

    // Obter os livros do usuário
    const books = await this.booksService.getBooksByUserId(userId);

    return {
      user, // Dados do usuário
      books, // Livros do usuário
      friends: [...followers.map((f) => f.follower), ...following.map((f) => f.following)], // Amigos
    };
  }


  @Get(':idFirebase')
  async findOne(@Param('idFirebase') idFirebase: string) {
    console.log('[GET /users/:idFirebase] idFirebase:', idFirebase);
    return this.userService.findByFirebaseId(idFirebase);
  }

  @Get(':userId/first30-with-follow-status')
  async findFirst30UsersWithFollowStatus(@Param('userId') userId: string) {
    // Buscar os 30 primeiros usuários
    const users = await this.userService.findFirst30Users();

    // Buscar as conexões do usuário atual
    const followingConnections = await this.connectionsService.getFollowing(userId);

    // Extrair IDs dos usuários seguidos
    const followingIds = followingConnections.map((connection) => connection.following._id.toString());

    // Adicionar o status de "seguindo" aos usuários
    const usersWithStatus = users.map((user) => ({
      ...user.toObject(),
      isFollowing: followingIds.includes((user._id as any).toString()),
    }));

    return usersWithStatus;
  }

  // @Get(':id/friends') // Alterado para buscar amigos pelo _id
  // async findUserAndFriends(@Param('id') id: string) {
  //   const user = await this.userService.findById(id); // Método atualizado
  //   const followers = await this.connectionsService.getFollowers(id);
  //   const following = await this.connectionsService.getFollowing(id);

  //   return {
  //     user,
  //     friends: [...followers.map((f) => f.follower), ...following.map((f) => f.following)],
  //   };
  // }

  @Post()
  async create(@Body() createUserDTO: CreateUserDTO) {
    return this.userService.create(createUserDTO);
  }

  @Patch(':idFirebase')
  async update(
    @Param('idFirebase') idFirebase: string,
    @Body() updateUserDTO: Partial<CreateUserDTO>,
  ) {
    return this.userService.update(idFirebase, updateUserDTO);
  }

  @Patch(':idFirebase/prefs')
  async updatePrefs(
    @Param('idFirebase') idFirebase: string,
    @Body() dto: UpdateUserPrefsDTO,
  ) {
    return this.userService.updatePrefs(idFirebase, dto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.userService.remove(id);
  }
}

