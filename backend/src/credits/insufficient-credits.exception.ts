import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Thrown when a user lacks the credits for an action. Maps to HTTP 402 Payment
 * Required with a typed body so the frontend can show an "out of credits —
 * redeem a coupon" prompt and deep-link to billing.
 */
export class InsufficientCreditsException extends HttpException {
  constructor(required: number, balance: number) {
    super(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        error: 'INSUFFICIENT_CREDITS',
        message: 'Not enough credits for this action.',
        required,
        balance,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
