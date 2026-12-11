import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from '../auth/dto/register.dto.js';

@Injectable()
export class UsersService {
    constructor(private readonly prisma: PrismaService) {}

    async createUser(dto: RegisterDto) {
    try {
      return await this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          email: dto.email.toLowerCase(),
          passwordHash: dto.password, // Already hashed in AuthService before passing here
          role: 'USER',
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });
    } catch (error: any) {
      // P2002 is Prisma's unique constraint violation code
      if (error.code === 'P2002') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
    }

    async findByEmail (email: string) {
        return this.prisma.user.findUnique({
            where: {email: email.toLowerCase() },
        });
    }

    async findById(id: string) {
        return this.prisma.user.findUnique({
            where: {id},
            select: {
                id: true,
                fullName: true,
                email: true,
                role: true,
                createdAt: true,
            },
        });
    }

    async findAll() {
        return this.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
        },
        });
    }
}
