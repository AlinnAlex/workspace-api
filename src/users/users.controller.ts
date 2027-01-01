import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiAcceptedResponse } from '@nestjs/swagger';
import { ApiProblemResponse } from '../common/api-problem-response.js';
import { registerBody, type RegisterBody } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /**
   * 202 with no body, whether or not the email already had an account: "we got
   * it", and nothing about what came of it.
   */
  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({
    description:
      'The registration was received. The answer is the same when the email already has an account.',
  })
  @ApiProblemResponse(
    400,
    'A value in the body is missing, of the wrong type, or breaks a rule.',
  )
  async register(
    @Body({ schema: registerBody }) body: RegisterBody,
  ): Promise<void> {
    await this.users.register(body);
  }
}

