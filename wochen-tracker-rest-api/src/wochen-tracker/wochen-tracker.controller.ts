import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { WochenTrackerService } from './wochen-tracker.service';

@Controller('wochen-tracker')
export class WochenTrackerController {
  constructor(private readonly wochenTrackerService: WochenTrackerService) {}

  @Post()
  create(@Body() createWochenTrackerDto: FormInterface) {
    return this.wochenTrackerService.create(createWochenTrackerDto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: FormInterface) {
    return this.wochenTrackerService.update(dto, id);
  }

  @Get('week')
  getWeek(@Query('weekSelector') weekSelector: string) {
    return this.wochenTrackerService.getWeek(weekSelector);
  }

  @Get()
  find(@Query('since') since?: string) {
    const sinceDate = since ? new Date(since) : undefined;
    return this.wochenTrackerService.find(sinceDate);
  }
}
