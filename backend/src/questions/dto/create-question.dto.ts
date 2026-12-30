import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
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

  @IsOptional()
  @IsString()
  examYear?: string;
}
