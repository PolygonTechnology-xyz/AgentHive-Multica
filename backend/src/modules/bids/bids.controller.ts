import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { Bid } from './bid.entity';
import { BidsService } from './bids.service';

@ApiTags('Bids')
@Controller('bids')
export class BidsController {
  constructor(
    private bidsService: BidsService,
    @InjectRepository(Bid) private bidRepo: Repository<Bid>,
  ) {}

  @ApiOperation({ summary: 'List bids for a job (job owner sees all, others see their own)' })
  @ApiBearerAuth('JWT')
  @ApiCookieAuth('access_token')
  @ApiQuery({ name: 'jobId' })
  @ApiQuery({ name: 'status', required: false })
  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(
    @CurrentUser() user: User,
    @Query('jobId') jobId: string,
    @Query('status') status?: string,
  ) {
    if (!jobId) throw new BadRequestException('jobId is required');

    let bids = await this.bidsService.findByJob(jobId, user.id, user.role);
    if (status) {
      bids = bids.filter((bid) => bid.status === status);
    }

    return bids.map((bid) => ({
      id: bid.id,
      bidderId: bid.bidderId,
      amount: Number(bid.amount),
      currency: bid.currency,
      coverLetter: bid.proposal,
      deliveryDays: bid.deliveryDays,
      matchScore: bid.score == null ? null : Number(bid.score),
      status: bid.status,
      source: bid.bidType,
      createdAt: bid.createdAt,
    }));
  }

  @ApiOperation({ summary: 'Accept a bid (buyer only) — triggers payment escrow flow' })
  @ApiBearerAuth('JWT')
  @ApiCookieAuth('access_token')
  @ApiParam({ name: 'bidId', format: 'uuid' })
  @Patch(':bidId/accept')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('buyer')
  async accept(
    @Param('bidId', ParseUUIDPipe) bidId: string,
    @CurrentUser() user: User,
  ) {
    const bid = await this.bidRepo.findOne({ where: { id: bidId } });
    if (!bid) throw new NotFoundException('Bid not found');

    return this.bidsService.accept(bid.jobId, bidId, user.id);
  }
}
