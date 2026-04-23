import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { WochenTrackerController } from './wochen-tracker.controller';
import { WochenTrackerService } from './wochen-tracker.service';

@Module({
  controllers: [WochenTrackerController],
  providers: [WochenTrackerService, PrismaService],
})
export class WochenTrackerModule {}
