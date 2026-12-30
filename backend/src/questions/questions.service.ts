import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateQuestionDto } from './dto/create-question.dto.js';
import { UpdateQuestionDto } from './dto/update-question.dto.js';
import { QueryQuestionsDto } from './dto/query-questions.dto.js';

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

  private async ensureSubjectExists(subjectId: number) {
    const subject = await this.prisma.subject.findUnique({
      where: { id: subjectId },
      select: { id: true },
    });

    if (!subject) {
      throw new NotFoundException(`Subject with ID ${subjectId} not found`);
    }
  }

  async findAll(query: QueryQuestionsDto) {
    const where: Prisma.QuestionWhereInput = {
      isDeleted: false,
    };

    if (query.subjectId !== undefined) {
      where.subjectId = query.subjectId;
    }

    if (query.examYear?.trim()) {
      where.examYear = query.examYear.trim();
    }

    if (query.search?.trim()) {
      where.questionText = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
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
        examYear: dto.examYear?.trim() || null,
      },
      include: SUBJECT_SELECT,
    });
  }

  async update(id: number, dto: UpdateQuestionDto) {
    await this.findOne(id);

    if (dto.subjectId !== undefined) {
      await this.ensureSubjectExists(dto.subjectId);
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
          examYear: dto.examYear.trim() || null,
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
