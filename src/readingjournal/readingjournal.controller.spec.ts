import { Test, TestingModule } from '@nestjs/testing';
import { ReadingJournalController } from './readingjournal.controller';

describe('ReadingJournalController', () => {
  let controller: ReadingJournalController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReadingJournalController],
    }).compile();

    controller = module.get<ReadingJournalController>(ReadingJournalController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
