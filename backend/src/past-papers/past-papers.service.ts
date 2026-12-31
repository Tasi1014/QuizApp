import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { CreatePastPaperDto } from './dto/create-past-paper.dto.js';
import { UpdatePastPaperDto } from './dto/update-past-paper.dto.js';
import { QueryPastPapersDto } from './dto/query-past-papers.dto.js';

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
export class PastPapersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  private normalizeExamYear(examYear?: string | null): string | null {
    if (examYear === null || examYear === undefined) return null;
    const trimmed = examYear.trim();
    if (trimmed === '' || trimmed.toLowerCase() === 'null') return null;
    return trimmed;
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

  private async ensureExamYearUnique(
    subjectId: number,
    examYear: string,
    excludeId?: number,
  ) {
    const existing = await this.prisma.pastPaper.findFirst({
      where: {
        subjectId,
        examYear,
        isDeleted: false,
        ...(excludeId !== undefined && { id: { not: excludeId } }),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `A past-year question paper for exam year ${examYear} already exists for this subject.`,
      );
    }
  }

  async findAll(query: QueryPastPapersDto) {
    const where: Prisma.PastPaperWhereInput = {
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

    return this.prisma.pastPaper.findMany({
      where,
      orderBy: [
        { examYear: { sort: 'desc', nulls: 'last' } },
        { updatedAt: 'desc' },
      ],
      include: SUBJECT_SELECT,
    });
  }

  async findOne(id: number) {
    const paper = await this.prisma.pastPaper.findFirst({
      where: { id, isDeleted: false },
      include: SUBJECT_SELECT,
    });

    if (!paper) {
      throw new NotFoundException(`Past paper with ID ${id} not found`);
    }

    return paper;
  }

  async create(dto: CreatePastPaperDto, file: Express.Multer.File) {
    await this.ensureSubjectExists(dto.subjectId);

    const normalizedExamYear = this.normalizeExamYear(dto.examYear);
    if (normalizedExamYear !== null) {
      await this.ensureExamYearUnique(dto.subjectId, normalizedExamYear);
    }

    const uploaded = await this.cloudinaryService.uploadImage(
      file,
      'bca-quiz/past-papers',
    );

    try {
      return await this.prisma.pastPaper.create({
        data: {
          subjectId: dto.subjectId,
          examYear: normalizedExamYear,
          title: dto.title?.trim() || null,
          imageUrl: uploaded.secureUrl,
          imagePublicId: uploaded.publicId,
        },
        include: SUBJECT_SELECT,
      });
    } catch (error) {
      await this.cloudinaryService.deleteImage(uploaded.publicId);
      throw error;
    }
  }

  async update(
    id: number,
    dto: UpdatePastPaperDto,
    file?: Express.Multer.File,
  ) {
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
      await this.ensureExamYearUnique(targetSubjectId, targetExamYear, id);
    }

    const uploaded = file
      ? await this.cloudinaryService.uploadImage(file, 'bca-quiz/past-papers')
      : null;

    try {
      const updated = await this.prisma.pastPaper.update({
        where: { id },
        data: {
          ...(dto.subjectId !== undefined && { subjectId: dto.subjectId }),
          ...(dto.examYear !== undefined && { examYear: targetExamYear }),
          ...(dto.title !== undefined && { title: dto.title?.trim() || null }),
          ...(uploaded && {
            imageUrl: uploaded.secureUrl,
            imagePublicId: uploaded.publicId,
          }),
        },
        include: SUBJECT_SELECT,
      });

      if (uploaded && existing.imagePublicId) {
        await this.cloudinaryService.deleteImage(existing.imagePublicId);
      }

      return updated;
    } catch (error) {
      if (uploaded) {
        await this.cloudinaryService.deleteImage(uploaded.publicId);
      }
      throw error;
    }
  }

  async remove(id: number) {
    const existing = await this.findOne(id);

    const deleted = await this.prisma.pastPaper.update({
      where: { id },
      data: { isDeleted: true },
      include: SUBJECT_SELECT,
    });

    await this.cloudinaryService.deleteImage(existing.imagePublicId);

    return deleted;
  }
}
