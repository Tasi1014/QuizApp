import { IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryQuestionsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'subjectId must be an integer' })
  subjectId?: number;

  @IsOptional()
  @IsString()
  examYear?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
