import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CorrectOption } from '@prisma/client';

export class CreateQuestionDto {
  @Type(() => Number)
  @IsInt({ message: 'subjectId must be an integer' })
  subjectId: number;

  @IsString()
  @IsNotEmpty({ message: 'Question text is required' })
  questionText: string;

  @IsString()
  @IsNotEmpty({ message: 'Option A is required' })
  optionA: string;

  @IsString()
  @IsNotEmpty({ message: 'Option B is required' })
  optionB: string;

  @IsString()
  @IsNotEmpty({ message: 'Option C is required' })
  optionC: string;

  @IsString()
  @IsNotEmpty({ message: 'Option D is required' })
  optionD: string;

  @IsEnum(CorrectOption, {
    message: 'correctOption must be one of A, B, C, or D',
  })
  correctOption: CorrectOption;

  @IsOptional()
  @IsString()
  explanation?: string;

  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString({ message: 'examYear must be a string' })
  @Matches(/^(19|20)\d{2}$/, {
    message: 'examYear must be a valid 4-digit year (e.g., 2081 or 2026)',
  })
  examYear?: string | null;
}
