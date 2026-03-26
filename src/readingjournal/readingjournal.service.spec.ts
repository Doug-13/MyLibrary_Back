import { Test, TestingModule } from '@nestjs/testing';
import { ReadingJournalService } from './readingjournal.service';

describe('ReadingJournalService', () => {
  let service: ReadingJournalService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ReadingJournalService],
    }).compile();

    service = module.get<ReadingJournalService>(ReadingJournalService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
