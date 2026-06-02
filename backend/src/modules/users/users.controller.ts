import { Body, Controller, Get, NotFoundException, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from './user.entity';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @ApiOperation({ summary: 'Get the current user profile' })
  @ApiBearerAuth('JWT')
  @ApiCookieAuth('access_token')
  @Get('me')
  async getMe(@CurrentUser() user: User) {
    const found = await this.usersService.findById(user.id);
    if (!found) throw new NotFoundException('User not found');

    return {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      bio: found.bio ?? '',
      skills: found.skills ?? [],
      handle: found.handle ?? '',
    };
  }

  @ApiOperation({ summary: 'Update the current user profile' })
  @ApiBearerAuth('JWT')
  @ApiCookieAuth('access_token')
  @Patch('me')
  updateMe(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }
}
