import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class CreatePastPaperDto {
  @Type(() => Number)
  @IsInt({ message: 'subjectId must be an integer' })
  @Min(1, { message: 'subjectId must be at least 1' })
  subjectId: number;

  @Transform(({ value }) => {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (trimmed === '' || trimmed.toLowerCase() === 'null') return null;
    return trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString({ message: 'examYear must be a string' })
  @Matches(/^(19|20)\d{2}$/, {
    message: 'examYear must be a valid 4-digit year (e.g., 2081 or 2026)',
  })
  examYear?: string | null;

  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString({ message: 'title must be a string' })
  title?: string;
}
