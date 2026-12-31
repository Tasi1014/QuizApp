import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateQuestionDto } from './dto/create-question.dto.js';
import { UpdateQuestionDto } from './dto/update-question.dto.js';
import { QueryQuestionsDto } from './dto/query-questions.dto.js';

const MAX_QUESTIONS_PER_EXAM_YEAR = 10;

const SUBJECT_SELECT = {
  subject: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
} as const;

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeExamYear(examYear?: string | null): string | null {
    if (examYear === null || examYear === undefined) return null;
    const trimmed = examYear.trim();
    return trimmed === '' ? null : trimmed;
  }

  private async ensureSubjectExists(subjectId: number) {
    const subject = await this.prisma.subject.findUnique({
      where: { id: subjectId },
      select: { id: true },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found`);
    }
  }

  private async ensureExamYearLimit(
    subjectId: number,
    examYear: string,
    excludeQuestionId?: number,
  ) {
    const count = await this.prisma.question.count({
      where: {
        subjectId,
        examYear,
        isDeleted: false,
        ...(excludeQuestionId !== undefined && {
          id: { not: excludeQuestionId },
        }),
      },
    });

    if (count >= MAX_QUESTIONS_PER_EXAM_YEAR) {
      throw new BadRequestException(
        `Exam year ${examYear} for this subject already has the maximum of 10 MCQs.`,
      );
    }
  }

  async getFilters(subjectId: number) {
    await this.ensureSubjectExists(subjectId);

    const groups = await this.prisma.question.groupBy({
      by: ['examYear'],
      where: {
        subjectId,
        isDeleted: false,
      },
      _count: {
        _all: true,
      },
    });

    let practiceCount = 0;
    const years: { year: string; count: number }[] = [];

    for (const group of groups) {
      const count = group._count._all;
      if (count <= 0) continue;

      if (group.examYear === null) {
        practiceCount += count;
      } else {
        years.push({ year: group.examYear, count });
      }
    }

    years.sort((a, b) =>
      b.year.localeCompare(a.year, undefined, { numeric: true }),
    );

    return {
      subjectId,
      years,
      practiceCount,
    };
  }

  async findAll(query: QueryQuestionsDto) {
    const where: Prisma.QuestionWhereInput = {
      isDeleted: false,
    };

    if (query.subjectId !== undefined) {
      where.subjectId = query.subjectId;
    }

    if (query.examYear !== undefined) {
      const normalized = query.examYear.trim();
      if (normalized.toLowerCase() === 'practice') {
        where.examYear = null;
      } else if (normalized !== '') {
        where.examYear = normalized;
      }
    }

    return this.prisma.question.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: SUBJECT_SELECT,
    });
  }

  async findOne(id: number) {
    const question = await this.prisma.question.findFirst({
      where: { id, isDeleted: false },
      include: SUBJECT_SELECT,
    });

    if (!question) {
      throw new NotFoundException(`Question with ID ${id} not found`);
    }

    return question;
  }

  async create(dto: CreateQuestionDto) {
    await this.ensureSubjectExists(dto.subjectId);

    const normalizedExamYear = this.normalizeExamYear(dto.examYear);
    if (normalizedExamYear !== null) {
      await this.ensureExamYearLimit(dto.subjectId, normalizedExamYear);
    }

    return this.prisma.question.create({
      data: {
        subjectId: dto.subjectId,
        questionText: dto.questionText.trim(),
        optionA: dto.optionA.trim(),
        optionB: dto.optionB.trim(),
        optionC: dto.optionC.trim(),
        optionD: dto.optionD.trim(),
        correctOption: dto.correctOption,
        explanation: dto.explanation?.trim() || null,
        examYear: normalizedExamYear,
      },
      include: SUBJECT_SELECT,
    });
  }

  async update(id: number, dto: UpdateQuestionDto) {
    const existing = await this.findOne(id);

    const targetSubjectId = dto.subjectId ?? existing.subjectId;
    if (dto.subjectId !== undefined) {
      await this.ensureSubjectExists(dto.subjectId);
    }

    const targetExamYear =
      dto.examYear !== undefined
        ? this.normalizeExamYear(dto.examYear)
        : existing.examYear;

    if (targetExamYear !== null) {
      await this.ensureExamYearLimit(targetSubjectId, targetExamYear, id);
    }

    return this.prisma.question.update({
      where: { id },
      data: {
        ...(dto.subjectId !== undefined && { subjectId: dto.subjectId }),
        ...(dto.questionText !== undefined && {
          questionText: dto.questionText.trim(),
        }),
        ...(dto.optionA !== undefined && { optionA: dto.optionA.trim() }),
        ...(dto.optionB !== undefined && { optionB: dto.optionB.trim() }),
        ...(dto.optionC !== undefined && { optionC: dto.optionC.trim() }),
        ...(dto.optionD !== undefined && { optionD: dto.optionD.trim() }),
        ...(dto.correctOption !== undefined && {
          correctOption: dto.correctOption,
        }),
        ...(dto.explanation !== undefined && {
          explanation: dto.explanation.trim() || null,
        }),
        ...(dto.examYear !== undefined && {
          examYear: targetExamYear,
        }),
      },
      include: SUBJECT_SELECT,
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.question.update({
      where: { id },
      data: { isDeleted: true },
      include: SUBJECT_SELECT,
    });
  }
}
