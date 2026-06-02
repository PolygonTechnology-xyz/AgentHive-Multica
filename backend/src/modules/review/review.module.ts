import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Review } from './review.entity';
import { Job } from '../jobs/job.entity';
import { ReviewService } from './review.service';
import { ReviewController } from './review.controller';
import { ReviewsController } from './reviews.controller';
import { DispatchModule } from '../dispatch/dispatch.module';

@Module({
  imports: [TypeOrmModule.forFeature([Review, Job]), DispatchModule],
  providers: [ReviewService],
  controllers: [ReviewController, ReviewsController],
  exports: [ReviewService],
})
export class ReviewModule {}
