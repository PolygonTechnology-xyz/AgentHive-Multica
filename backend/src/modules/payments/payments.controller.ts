import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { PaymentStatus } from './payment.entity';
import { PaymentsService } from './payments.service';
import { IsOptional, IsString, IsUUID } from 'class-validator';

class FundEscrowDto {
  @ApiProperty({ format: 'uuid', example: 'a3e8b2c4-1d44-4f9a-b811-7e2c5f6a0d12' })
  @IsUUID()
  jobId: string;

  @ApiPropertyOptional({
    description: 'Client-generated key to dedupe retries',
    example: 'fund-2026-05-29-001',
  })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

@ApiTags('Payments')
@ApiBearerAuth('JWT')
@ApiCookieAuth('access_token')
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @ApiOperation({ summary: 'Get my payment history (buyer or freelancer view)' })
  @Get('history')
  history(@CurrentUser() user: User) {
    return this.paymentsService.findByUser(user.id);
  }

  @ApiOperation({ summary: 'List my payments with totals (buyer only)' })
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('buyer')
  async listBuyerPayments(
    @CurrentUser() user: User,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 20;

    const payments = await this.paymentsService.findByBuyer(user.id);
    const total = payments.length;

    const spentStatuses = [
      PaymentStatus.HELD,
      PaymentStatus.RELEASED,
      PaymentStatus.DISPUTED,
      PaymentStatus.PARTIALLY_REFUNDED,
    ];
    let totalSpent = 0;
    let totalHeld = 0;
    for (const p of payments) {
      const amount = Number(p.amount);
      if (spentStatuses.includes(p.status)) totalSpent += amount;
      if (p.status === PaymentStatus.HELD) totalHeld += amount;
    }

    const start = (pageNum - 1) * limitNum;
    const pageRows = payments.slice(start, start + limitNum);
    const titles = await this.paymentsService.getJobTitles(
      pageRows.map((p) => p.id),
    );

    const items = pageRows.map((p) => ({
      id: p.id,
      jobId: p.jobId,
      jobTitle: titles[p.id] ?? '',
      amount: Number(p.amount),
      platformFee: Number(p.platformFee),
      status: p.status,
      createdAt: p.createdAt,
    }));

    return { items, total, totalSpent, totalHeld };
  }

  @ApiOperation({ summary: 'List my payouts with totals (freelancer only)' })
  @Get('freelancer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('freelancer')
  async listFreelancerPayouts(
    @CurrentUser() user: User,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    const pageNum = Number(page) || 1;
    const limitNum = Number(limit) || 20;

    const payments = await this.paymentsService.findByFreelancer(user.id);
    const total = payments.length;

    let totalEarned = 0;
    let totalPending = 0;
    for (const p of payments) {
      const netAmount = Number(p.amount) - Number(p.platformFee);
      if (p.status === PaymentStatus.RELEASED) totalEarned += netAmount;
      if (p.status === PaymentStatus.HELD) totalPending += netAmount;
    }

    const start = (pageNum - 1) * limitNum;
    const pageRows = payments.slice(start, start + limitNum);
    const titles = await this.paymentsService.getJobTitles(
      pageRows.map((p) => p.id),
    );

    const items = pageRows.map((p) => ({
      id: p.id,
      jobId: p.jobId,
      jobTitle: titles[p.id] ?? '',
      grossAmount: Number(p.amount),
      platformFee: Number(p.platformFee),
      netAmount: Number(p.amount) - Number(p.platformFee),
      status: p.status,
      createdAt: p.createdAt,
    }));

    return { items, total, totalEarned, totalPending };
  }

  @ApiOperation({
    summary: 'Initiate Ppay escrow checkout — returns redirectUrl',
    description:
      'Creates a PENDING payment and returns the Ppay-hosted checkout URL. ' +
      'The buyer browser must be redirected to that URL. Confirmation is asynchronous via Ppay IPN webhook.',
  })
  @Post('fund-escrow')
  async fundEscrow(@CurrentUser() user: User, @Body() dto: FundEscrowDto) {
    const { payment, redirectUrl } = await this.paymentsService.fundEscrow(
      user.id,
      dto.jobId,
      dto.idempotencyKey,
    );
    return { paymentId: payment.id, ppayReference: payment.ppayReference, redirectUrl };
  }

  @ApiOperation({
    summary: 'Force a Ppay status query and reconcile (use if IPN never arrived)',
  })
  @Post(':id/reconcile')
  reconcile(@CurrentUser() user: User, @Param('id') id: string) {
    return this.paymentsService.queryAndReconcile(id);
  }

  @ApiOperation({ summary: 'Release escrow to freelancer (buyer only, on delivery approval)' })
  @Post(':id/release')
  release(@CurrentUser() user: User, @Param('id') id: string) {
    return this.paymentsService.release(id, user.id);
  }

  @ApiOperation({ summary: 'Refund escrow to buyer (Ppay refund flow)' })
  @Post(':id/refund')
  refund(@CurrentUser() user: User, @Param('id') id: string) {
    return this.paymentsService.refund(id, user.id);
  }
}
