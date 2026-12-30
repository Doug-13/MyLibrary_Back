import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  AddCopiesDto,
  AddMemberDto,
  CreateLibraryDto,
  CreateLibraryLoanDto,
  CreateTitleDto,
  ReaderDto,
  UpdateCopyDto,
  UpdateLibraryDto,
  UpdateReaderDto,
  UpdateTitleDto,
} from './dto/libraries.dto';
import { LibrariesService } from './libraries.service';
import { LibraryAccessGuard, LibraryAdmin } from './library-access.guard';

@Controller('libraries')
@UseGuards(LibraryAccessGuard)
export class LibrariesController {
  constructor(private readonly service: LibrariesService) {}

  @Get('mine')
  mine(@Req() req: any) {
    return this.service.mine(req.user.id);
  }

  /** Busca de livros para preencher cadastros (GET /libraries/book-search?q=). */
  @Get('book-search')
  bookSearch(@Query('q') q: string) {
    return this.service.searchCatalog(q);
  }

  @Post()
  create(@Req() req: any, @Body() dto: CreateLibraryDto) {
    return this.service.create(req.user.id, dto);
  }

  @LibraryAdmin()
  @Patch(':libraryId')
  update(@Param('libraryId') id: string, @Body() dto: UpdateLibraryDto) {
    return this.service.update(id, dto);
  }

  @Get(':libraryId/dashboard')
  dashboard(@Param('libraryId') id: string) {
    return this.service.dashboard(id);
  }

  // ----- Acervo -----
  @Get(':libraryId/titles')
  titles(@Param('libraryId') id: string, @Query() query: any) {
    return this.service.listTitles(id, query);
  }

  @Post(':libraryId/titles')
  createTitle(@Param('libraryId') id: string, @Body() dto: CreateTitleDto) {
    return this.service.createTitle(id, dto);
  }

  @Get(':libraryId/titles/:titleId')
  title(@Param('libraryId') id: string, @Param('titleId') titleId: string) {
    return this.service.getTitle(id, titleId);
  }

  @Patch(':libraryId/titles/:titleId')
  updateTitle(@Param('libraryId') id: string, @Param('titleId') titleId: string, @Body() dto: UpdateTitleDto) {
    return this.service.updateTitle(id, titleId, dto);
  }

  @Delete(':libraryId/titles/:titleId')
  deleteTitle(@Param('libraryId') id: string, @Param('titleId') titleId: string) {
    return this.service.deleteTitle(id, titleId);
  }

  @Post(':libraryId/titles/:titleId/copies')
  addCopies(@Param('libraryId') id: string, @Param('titleId') titleId: string, @Body() dto: AddCopiesDto) {
    return this.service.addCopies(id, titleId, dto);
  }

  @Get(':libraryId/available-copies')
  availableCopies(@Param('libraryId') id: string, @Query('q') q: string) {
    return this.service.findAvailableCopies(id, q);
  }

  @Patch(':libraryId/copies/:copyId')
  updateCopy(@Param('libraryId') id: string, @Param('copyId') copyId: string, @Body() dto: UpdateCopyDto) {
    return this.service.updateCopy(id, copyId, dto);
  }

  @Delete(':libraryId/copies/:copyId')
  deleteCopy(@Param('libraryId') id: string, @Param('copyId') copyId: string) {
    return this.service.deleteCopy(id, copyId);
  }

  // ----- Leitores -----
  @Get(':libraryId/readers')
  readers(@Param('libraryId') id: string, @Query() query: any) {
    return this.service.listReaders(id, query);
  }

  @Post(':libraryId/readers')
  createReader(@Param('libraryId') id: string, @Body() dto: ReaderDto) {
    return this.service.createReader(id, dto);
  }

  @Get(':libraryId/readers/:readerId')
  reader(@Param('libraryId') id: string, @Param('readerId') readerId: string) {
    return this.service.getReader(id, readerId);
  }

  @Patch(':libraryId/readers/:readerId')
  updateReader(@Param('libraryId') id: string, @Param('readerId') readerId: string, @Body() dto: UpdateReaderDto) {
    return this.service.updateReader(id, readerId, dto);
  }

  @Delete(':libraryId/readers/:readerId')
  deleteReader(@Param('libraryId') id: string, @Param('readerId') readerId: string) {
    return this.service.deleteReader(id, readerId);
  }

  // ----- Empréstimos -----
  @Get(':libraryId/loans')
  loans(@Param('libraryId') id: string, @Query() query: any) {
    return this.service.listLoans(id, query);
  }

  @Post(':libraryId/loans')
  createLoan(@Param('libraryId') id: string, @Body() dto: CreateLibraryLoanDto, @Req() req: any) {
    return this.service.createLoan(id, req.user.id, dto);
  }

  /** { lost: true } encerra o empréstimo e marca o exemplar como perdido. */
  @Post(':libraryId/loans/:loanId/return')
  @HttpCode(200)
  returnLoan(@Param('libraryId') id: string, @Param('loanId') loanId: string, @Body() body: any, @Req() req: any) {
    return this.service.returnLoan(id, loanId, req.user.id, body?.lost === true);
  }

  @Post(':libraryId/loans/:loanId/renew')
  @HttpCode(200)
  renewLoan(@Param('libraryId') id: string, @Param('loanId') loanId: string) {
    return this.service.renewLoan(id, loanId);
  }

  // ----- Equipe -----
  @Get(':libraryId/members')
  members(@Param('libraryId') id: string) {
    return this.service.listMembers(id);
  }

  @LibraryAdmin()
  @Post(':libraryId/members')
  addMember(@Param('libraryId') id: string, @Body() dto: AddMemberDto) {
    return this.service.addMember(id, dto);
  }

  @LibraryAdmin()
  @Delete(':libraryId/members/:memberId')
  removeMember(@Param('libraryId') id: string, @Param('memberId') memberId: string) {
    return this.service.removeMember(id, memberId);
  }
}
