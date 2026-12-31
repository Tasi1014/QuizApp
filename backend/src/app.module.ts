import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SubjectsModule } from './subjects/subjects.module.js';
import { QuestionsModule } from './questions/questions.module.js';
import { CloudinaryModule } from './cloudinary/cloudinary.module.js';
import { PastPapersModule } from './past-papers/past-papers.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    UsersModule,
    AuthModule,
    SubjectsModule,
    QuestionsModule,
    CloudinaryModule,
    PastPapersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
