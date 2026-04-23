import { PartialType } from '@nestjs/mapped-types';
import { CreateWochenTrackerDto } from './create-wochen-tracker.dto';

export class UpdateWochenTrackerDto extends PartialType(CreateWochenTrackerDto) {}
