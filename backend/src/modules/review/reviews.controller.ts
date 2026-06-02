import { Body, Controller, NotFoundException, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/user.entity';
import { ReviewService } from './review.service';
import { DispatchService } from '../dispatch/dispatch.service';

class CreateReviewBodyDto {
  @ApiProperty({ format: 'uuid', example: '5a2c1d44-3b81-4e9f-9a12-7c8f3e2b1d04' })
  @IsUUID()
  jobId: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  rating: number;

  @ApiPropertyOptional({ example: 'Delivered on time and exceeded expectations.' })
  @IsOptional()
  @IsString()
  comment?: string;
}

@ApiTags('Reviews')
@Controller('reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReviewsController {
  constructor(
    private reviewService: ReviewService,
    private dispatchService: DispatchService,
  ) {}

  @ApiOperation({ summary: 'Leave a review on a completed job (buyer only)' })
  @ApiBearerAuth('JWT')
  @ApiCookieAuth('access_token')
  @Post()
  @Roles('buyer')
  async create(@CurrentUser() user: User, @Body() dto: CreateReviewBodyDto) {
    const dispatch = await this.dispatchService.findByJob(dto.jobId);
    if (!dispatch) {
      throw new NotFoundException('Job has no assigned freelancer to review');
    }

    return this.reviewService.create(
      dto.jobId,
      user.id,
      dispatch.freelancerId,
      dto.rating,
      dto.comment,
    );
  }
}
