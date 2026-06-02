import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsUUID } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { DeliveryService } from './delivery.service';
import { DispatchService } from '../dispatch/dispatch.service';

class CreateDeliveryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  jobId: string;

  @ApiProperty({ required: false, example: 'Initial delivery. See attached files.' })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attachmentUrls?: string[];
}

class RequestRevisionDto {
  @ApiProperty({ example: 'Please tweak the hero copy.' })
  @IsString()
  revisionNote: string;
}

@ApiTags('Deliveries')
@ApiBearerAuth('JWT')
@ApiCookieAuth('access_token')
@Controller('deliveries')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeliveriesController {
  constructor(
    private deliveryService: DeliveryService,
    private dispatchService: DispatchService,
  ) {}

  @ApiOperation({ summary: 'List deliveries for a job' })
  @ApiQuery({ name: 'jobId' })
  @Get()
  async findByJob(@Query('jobId') jobId: string) {
    if (!jobId) throw new BadRequestException('jobId is required');

    const dispatch = await this.dispatchService.findByJob(jobId);
    if (!dispatch) return [];

    const deliveries = await this.deliveryService.findByDispatch(dispatch.id);

    return deliveries.map((delivery) => ({
      id: delivery.id,
      jobId,
      note: delivery.message,
      attachmentUrls: delivery.attachments ?? [],
      revisionRound: delivery.revisionRound,
      status: dispatch.status,
      createdAt: delivery.submittedAt,
    }));
  }

  @ApiOperation({ summary: 'Submit a delivery (freelancer)' })
  @Roles('freelancer')
  @Post()
  async create(@CurrentUser() user: User, @Body() dto: CreateDeliveryDto) {
    const dispatch = await this.dispatchService.findByJob(dto.jobId);
    if (!dispatch) throw new NotFoundException('No dispatch for job');

    return this.deliveryService.submit(dispatch.id, user.id, {
      message: dto.note,
      // Frontend sends a flat list of URLs; service stores them as-is in the JSON column.
      attachments: dto.attachmentUrls as unknown as { name: string; url: string }[],
    });
  }

  @ApiOperation({ summary: 'Approve a delivery (buyer)' })
  @Roles('buyer')
  @Patch(':id/approve')
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.deliveryService.approve(id, user.id);
    return { ok: true };
  }

  @ApiOperation({ summary: 'Request a revision on a delivery (buyer)' })
  @Roles('buyer')
  @Patch(':id/revision')
  async requestRevision(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body() dto: RequestRevisionDto,
  ) {
    await this.deliveryService.requestRevision(id, user.id, dto.revisionNote);
    return { ok: true };
  }
}
