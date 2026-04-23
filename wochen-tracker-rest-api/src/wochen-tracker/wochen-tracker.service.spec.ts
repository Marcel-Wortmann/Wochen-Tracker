import { Test, TestingModule } from '@nestjs/testing';
import { WochenTrackerService } from './wochen-tracker.service';

describe('WochenTrackerService', () => {
  let service: WochenTrackerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WochenTrackerService],
    }).compile();

    service = module.get<WochenTrackerService>(WochenTrackerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
