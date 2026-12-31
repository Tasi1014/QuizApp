import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSubjectDto } from './dto/create-subject.dto.js';
import { UpdateSubjectDto } from './dto/update-subject.dto.js';
import { QuerySubjectsDto } from './dto/query-subjects.dto.js';

const ACTIVE_QUESTIONS_INCLUDE = {
  _count: {
    select: {
      questions: {
        where: { isDeleted: false },
      },
    },
  },
} as const;

@Injectable()
export class SubjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QuerySubjectsDto = {}) {
    return this.prisma.subject.findMany({
      where: query.semester ? { semester: query.semester } : undefined,
      orderBy: { code: 'asc' },
      include: ACTIVE_QUESTIONS_INCLUDE,
    });
  }

  async findOne(id: number) {
    const subject = await this.prisma.subject.findUnique({
      where: { id },
      include: ACTIVE_QUESTIONS_INCLUDE,
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${id} not found`);
    }

    return subject;
  }

  async create(dto: CreateSubjectDto) {
    try {
      return await this.prisma.subject.create({
        data: {
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          semester: dto.semester ?? 6,
          description: dto.description?.trim() || null,
        },
        include: ACTIVE_QUESTIONS_INCLUDE,
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'A subject with this code or name already exists',
        );
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateSubjectDto) {
    await this.findOne(id);

    try {
      return await this.prisma.subject.update({
        where: { id },
        data: {
          ...(dto.code !== undefined && {
            code: dto.code.trim().toUpperCase(),
          }),
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.semester !== undefined && { semester: dto.semester }),
          ...(dto.description !== undefined && {
            description: dto.description.trim() || null,
          }),
        },
        include: ACTIVE_QUESTIONS_INCLUDE,
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'A subject with this code or name already exists',
        );
      }
      if (error?.code === 'P2025') {
        throw new NotFoundException(`Subject with ID ${id} not found`);
      }
      throw error;
    }
  }

  async remove(id: number) {
    await this.findOne(id);

    try {
      return await this.prisma.subject.delete({
        where: { id },
      });
    } catch (error: any) {
      if (error?.code === 'P2025') {
        throw new NotFoundException(`Subject with ID ${id} not found`);
      }
      throw error;
    }
  }
}
