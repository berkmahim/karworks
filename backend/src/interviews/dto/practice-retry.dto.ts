import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Body for `POST /interviews/:id/practice-question`.
 *
 * The candidate clicks "Try this again" on a QuestionFeedback row → the
 * frontend pulls that row's `question` text and POSTs it here. We don't
 * accept an index because the caller has already loaded the question text
 * client-side and we'd otherwise need to re-fetch + re-derive on the server.
 */
export class CreatePracticeRetryDto {
  @ApiProperty({
    description:
      'Verbatim question text the agent should ask in the retry session.',
    example:
      'How do you decide between server and client components in Next.js?',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8, {
    message: 'Question text must be at least 8 characters long',
  })
  @MaxLength(500)
  question: string;
}
