import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../cloudinary/cloudinary.module.js';
import { PastPapersController } from './past-papers.controller.js';
import { PastPapersService } from './past-papers.service.js';

@Module({
  imports: [CloudinaryModule],
  controllers: [PastPapersController],
  providers: [PastPapersService],
  exports: [PastPapersService],
})
export class PastPapersModule {}
