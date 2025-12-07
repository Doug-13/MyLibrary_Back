import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  NotFoundException,
} from '@nestjs/common';
import { UserService } from './users.service';
import { ConnectionsService } from '../connections/connections.service';
import { BooksService } from '../books/books.service';
import { UpdateUserPrefsDTO, CreateUserDTO } from './dto/users.dto';

@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly connectionsService: ConnectionsService,
    private readonly booksService: BooksService,
  ) {}

  /** ============================================================
   *  LISTAGEM
   *  ============================================================ */
  @Get()
  async findAll() {
    return this.userService.findAll();
  }

  /** ============================================================
   *  REGISTRO TRADICIONAL (EMAIL/SENHA)
   *  Front cria no Firebase e depois chama essa rota
   *
   *  POST /users/register
   *  ============================================================ */
  @Post('register')
  async register(@Body() body: CreateUserDTO) {
    console.log('🔥 RECEBIDO /users/register:', body);
    if (!body?.idFirebase || !body?.nome_completo || !body?.email) {
      throw new NotFoundException(
        'Campos obrigatórios: idFirebase, nome_completo, email',
      );
    }

    return this.userService.registerUser(body);
  }

  /** ============================================================
   *  LOGIN / CADASTRO VIA GOOGLE (upsert idempotente)
   *
   *  POST /users/google-login
   *  ============================================================ */
  @Post('google-login')
  async googleLogin(@Body() body: CreateUserDTO) {
    if (!body?.idFirebase || !body?.nome_completo || !body?.email) {
      throw new NotFoundException(
        'Campos obrigatórios: idFirebase, nome_completo, email',
      );
    }
    return this.userService.upsertByFirebase(body);
  }

  /** ============================================================
   *  GET POR idFirebase
   *  ============================================================ */
  @Get('firebase/:idFirebase')
  async findByFirebase(@Param('idFirebase') idFirebase: string) {
    return this.userService.findByFirebaseIdOrThrow(idFirebase);
  }

  /** Rotina antiga, mantida por compatibilidade */
  @Get(':idFirebase')
  async findOne(@Param('idFirebase') idFirebase: string) {
    return this.userService.findByFirebaseId(idFirebase);
  }

  /** ============================================================
   *  UPDATE POR idFirebase
   *  ============================================================ */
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

  /** ============================================================
   *  GET / UPDATE / PREFS POR _id (Mongo)
   *  ============================================================ */
  @Get('id/:userId')
  async findOneByMongoId(@Param('userId') userId: string) {
    return this.userService.findByIdRaw(userId);
  }

  @Patch('id/:userId')
  async updateByMongoId(
    @Param('userId') userId: string,
    @Body() dto: Partial<CreateUserDTO>,
  ) {
    return this.userService.updateById(userId, dto);
  }

  @Patch('id/:userId/prefs')
  async updatePrefsByMongoId(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserPrefsDTO,
  ) {
    return this.userService.updatePrefsById(userId, dto);
  }

  /** ============================================================
   *  RELACIONAMENTOS
   *  ============================================================ */
  @Get(':userId/friends')
  async findUserAndFriends(@Param('userId') userId: string) {
    const user = await this.userService.findById(userId);
    const followers = await this.connectionsService.getFollowers(userId);
    const following = await this.connectionsService.getFollowing(userId);
    const books = await this.booksService.getBooksByUserId(userId);

    return {
      user,
      books,
      friends: [
        ...followers.map((f) => f.follower),
        ...following.map((f) => f.following),
      ],
    };
  }

  @Get(':userId/first30-with-follow-status')
  async findFirst30UsersWithFollowStatus(@Param('userId') userId: string) {
    const users = await this.userService.findFirst30Users();
    const followingConnections =
      await this.connectionsService.getFollowing(userId);

    const followingIds = followingConnections.map((c) =>
      c.following._id.toString(),
    );

    return users.map((u) => ({
      ...u.toObject(),
      isFollowing: followingIds.includes((u._id as any).toString()),
    }));
  }

  /** ============================================================
   *  DELETE POR _id (Mongo)
   *  ============================================================ */
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.userService.remove(id);
  }
}
