import { Body, Controller, Get, Param, Patch, Req } from '@nestjs/common';
import { ReadingProgressService } from './reading-progress.service';
import { UpdateReadingProgressDto } from './dto/update-reading-progress.dto';

@Controller('reading-progress')
export class ReadingProgressController {
  constructor(
    private readonly readingProgressService: ReadingProgressService,
  ) {}

  @Patch('book/:bookId')
  async updateProgress(
    @Param('bookId') bookId: string,
    @Body() dto: UpdateReadingProgressDto,
    @Req() req: any,
  ) {
    return this.readingProgressService.updateBookReadingProgress(bookId, dto, req.user?.id);
  }

  @Get('book/:bookId')
  async getByBook(@Param('bookId') bookId: string) {
    return this.readingProgressService.findByBook(bookId);
  }

  @Get('user/:userId')
  async getByUser(@Param('userId') userId: string) {
    return this.readingProgressService.findByUser(userId);
  }

  @Get('user/:userId/today')
  async getToday(@Param('userId') userId: string) {
    return this.readingProgressService.getTodayPagesByUser(userId);
  }
}