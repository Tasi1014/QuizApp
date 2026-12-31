import { IsInt, IsOptional, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryQuestionsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'subjectId must be an integer' })
  subjectId?: number;

  @IsOptional()
  @Matches(/^(practice|(19|20)\d{2})$/i, {
    message:
      'examYear must be "practice" or a valid 4-digit year (e.g., 2081 or 2026)',
  })
  examYear?: string;
}
