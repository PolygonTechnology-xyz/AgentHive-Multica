import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Job } from './job.entity';
import { Bid } from '../bids/bid.entity';
import { Payment } from '../payments/payment.entity';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { BidsModule } from '../bids/bids.module';

@Module({
  imports: [TypeOrmModule.forFeature([Job, Bid, Payment]), BidsModule],
  providers: [JobsService],
  controllers: [JobsController],
  exports: [JobsService],
})
export class JobsModule {}
