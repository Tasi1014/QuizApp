import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSubjectDto {
  @IsString()
  @IsNotEmpty({ message: 'Subject code is required' })
  code: string;

  @IsString()
  @IsNotEmpty({ message: 'Subject name is required' })
  name: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Semester must be an integer' })
  @Min(1, { message: 'Semester must be between 1 and 8' })
  @Max(8, { message: 'Semester must be between 1 and 8' })
  semester?: number;

  @IsOptional()
  @IsString()
  description?: string;
}
