import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Delivery } from './delivery.entity';
import { Dispatch } from '../dispatch/dispatch.entity';
import { Job } from '../jobs/job.entity';
import { Payment } from '../payments/payment.entity';
import { DeliveryService } from './delivery.service';
import { DeliveryController } from './delivery.controller';
import { DeliveriesController } from './deliveries.controller';
import { DispatchModule } from '../dispatch/dispatch.module';

@Module({
  imports: [TypeOrmModule.forFeature([Delivery, Dispatch, Job, Payment]), DispatchModule],
  providers: [DeliveryService],
  controllers: [DeliveryController, DeliveriesController],
  exports: [DeliveryService],
})
export class DeliveryModule {}
