import { Test, TestingModule } from '@nestjs/testing';
import { WochenTrackerController } from './wochen-tracker.controller';
import { WochenTrackerService } from './wochen-tracker.service';

describe('WochenTrackerController', () => {
  let controller: WochenTrackerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WochenTrackerController],
      providers: [WochenTrackerService],
    }).compile();

    controller = module.get<WochenTrackerController>(WochenTrackerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
