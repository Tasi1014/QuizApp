export type Role = 'USER' | 'ADMIN';

export type CorrectOption = 'A' | 'B' | 'C' | 'D';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isActive?: boolean;
  createdAt?: string;
}

export interface LoginResponse {
  access_token: string;
  user: User;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  semester: number;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    questions: number;
  };
}

export interface QuestionSubjectRef {
  id: number;
  code: string;
  name: string;
}

export interface Question {
  id: number;
  subjectId: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOption;
  explanation: string | null;
  examYear: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  subject?: QuestionSubjectRef;
}

export interface CreateSubjectPayload {
  code: string;
  name: string;
  semester?: number;
  description?: string;
}

export type UpdateSubjectPayload = Partial<CreateSubjectPayload>;

export interface QuestionYearCount {
  year: string;
  count: number;
}

export interface QuestionFiltersResponse {
  subjectId: number;
  years: QuestionYearCount[];
  practiceCount: number;
}

export interface CreateQuestionPayload {
  subjectId: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOption;
  explanation?: string;
  examYear?: string | null;
}

export type UpdateQuestionPayload = Partial<CreateQuestionPayload>;

export interface PastPaper {
  id: number;
  subjectId: number;
  examYear: string | null;
  title: string | null;
  imageUrl: string;
  imagePublicId: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  subject?: QuestionSubjectRef;
}
