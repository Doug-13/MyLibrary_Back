import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  BadRequestException,
  Req,
} from '@nestjs/common';
import { AdminOnly } from '../auth/decorators';

/** Campos privados que nunca vão para outros usuários (LGPD). */
const PRIVATE_FIELDS = [
  'email',
  'telefone',
  'endereco',
  'data_nascimento',
  'expoPushToken',
  'notifications',
  'idFirebase',
  'referred_by',
  'referred_at',
  'engagement',
  'ai_profile',
  'recommendations_cache',
  'missing_cache',
];

function toPublicUser(u: any) {
  if (!u || typeof u !== 'object' || u._bsontype) return u; // ObjectId não populado
  const obj = typeof u.toObject === 'function' ? u.toObject() : { ...u };
  for (const f of PRIVATE_FIELDS) delete obj[f];
  return obj;
}
import { UserService } from './users.service';
import { AccountService } from './account.service';
import { ConnectionsService } from '../connections/connections.service';
import { BooksService } from '../books/books.service';
import { UpdateUserPrefsDTO, CreateUserDTO } from './dto/users.dto';

@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly connectionsService: ConnectionsService,
    private readonly booksService: BooksService,
    private readonly accountService: AccountService,
  ) { }

  /** ============================================================
   *  BUSCA GLOBAL
   *  GET /users/search?q=nome&limit=50
   *  ============================================================ */
  @Get('search')
  async searchUsers(@Query('q') q: string, @Query('limit') limit = '50') {
    if (!q || q.trim().length < 2) return [];
    return this.userService.searchUsers(q.trim(), Number(limit));
  }

  /** ============================================================
   *  LISTAGEM
   *  GET /users
   *  ============================================================ */
  @AdminOnly()
  @Get()
  async findAll() {
    return this.userService.findAll();
  }

  /** ============================================================
   *  REGISTRO TRADICIONAL (EMAIL/SENHA)
   *  POST /users/register
   *  ============================================================ */
  @Post('register')
  async register(@Body() body: CreateUserDTO) {
    if (!body?.idFirebase || !body?.nome_completo || !body?.email) {
      throw new BadRequestException(
        'Campos obrigatórios: idFirebase, nome_completo, email',
      );
    }
    return this.userService.registerUser(body);
  }

  /** ============================================================
   *  GOOGLE LOGIN (UPSERT)
   *  POST /users/google-login
   *  ============================================================ */
  @Post('google-login')
  async googleLogin(@Body() body: Partial<CreateUserDTO>) {
    if (!body?.idFirebase) {
      throw new BadRequestException('Campo obrigatório: idFirebase');
    }
    return this.userService.googleLoginUpsert(body);
  }

  /** ============================================================
   *  GET/UPDATE POR Firebase UID
   *  GET  /users/firebase/:idFirebase
   *  PATCH /users/firebase/:idFirebase
   *  PATCH /users/firebase/:idFirebase/prefs
   *  ============================================================ */
  @Get('firebase/:idFirebase')
  async findByFirebase(@Param('idFirebase') idFirebase: string) {
    return this.userService.findByFirebaseIdOrThrow(idFirebase);
  }

  @Patch('firebase/:idFirebase')
  async updateByFirebase(
    @Param('idFirebase') idFirebase: string,
    @Body() dto: Partial<CreateUserDTO>,
  ) {
    return this.userService.updateByFirebaseId(idFirebase, dto);
  }

  @Patch('firebase/:idFirebase/prefs')
  async updatePrefsByFirebase(
    @Param('idFirebase') idFirebase: string,
    @Body() dto: UpdateUserPrefsDTO,
  ) {
    return this.userService.updatePrefsByFirebaseId(idFirebase, dto);
  }

  /** ============================================================
   *  GET/UPDATE POR Mongo _id
   *  GET   /users/id/:userId
   *  PATCH /users/id/:userId
   *  ============================================================ */
  @Get('id/:userId')
  async findOneByMongoId(@Param('userId') userId: string, @Req() req: any) {
    const user = await this.userService.findByIdOrThrow(userId);
    // Perfil completo só para o próprio usuário. Sem token (app antigo, AUTH_MODE=permissive)
    // mantém o comportamento anterior até você ativar AUTH_MODE=enforce.
    if (req.user && req.user.id !== String(userId)) return toPublicUser(user);
    return user;
  }

  @Patch('id/:userId')
  async updateByMongoId(
    @Param('userId') userId: string,
    @Body() dto: Partial<CreateUserDTO>,
  ) {
    return this.userService.updateByMongoId(userId, dto);
  }

  /** ============================================================
   *  RELACIONAMENTOS (Mongo _id)
   *  GET /users/id/:userId/first30-with-follow-status
   *  GET /users/id/:userId/friends
   *  ============================================================ */
  @Get('id/:userId/first30-with-follow-status')
  async findFirst30UsersWithFollowStatus(@Param('userId') userId: string) {
    const users = await this.userService.findFirst30Users();

    const followingConnections =
      await this.connectionsService.getFollowing(userId);

    const followingIds = followingConnections.map((c) =>
      c.following._id.toString(),
    );

    return users.map((u) => ({
      ...toPublicUser(u),
      isFollowing: followingIds.includes(u._id.toString()),
    }));
  }

  @Get('id/:userId/friends')
  async findUserAndFriends(@Param('userId') userId: string) {
    const user = await this.userService.findByIdOrThrow(userId);
    const followers = await this.connectionsService.getFollowers(userId);
    const following = await this.connectionsService.getFollowing(userId);
    const books = await this.booksService.getBooksByUserId(userId);

    return {
      user: toPublicUser(user),
      books,
      friends: [
        ...followers.map((f) => toPublicUser(f.follower)),
        ...following.map((f) => toPublicUser(f.following)),
      ],
    };
  }

  /** ============================================================
   *  SUGESTÕES DE AMIZADE
   *  GET /users/id/:userId/suggestions?limit=30
   *  ============================================================ */
  @Get('id/:userId/suggestions')
  async suggestions(@Param('userId') userId: string, @Query('limit') limit = '30') {
    return this.userService.getFriendSuggestions(userId, Number(limit) || 30);
  }


  /** ============================================================
   *  DELETE POR Mongo _id
   *  DELETE /users/id/:userId
   *  ============================================================ */
  @Delete('id/:userId')
  async remove(@Param('userId') userId: string, @Req() req: any) {
    // Com login confirmado, os dados pessoais saem junto. Sem token (app antigo) fica como antes.
    if (req.user) return this.accountService.deleteAccount(userId);
    return this.userService.removeByMongoId(userId);
  }
}
