-- CreateTable
CREATE TABLE "past_papers" (
    "id" SERIAL NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "examYear" TEXT,
    "title" TEXT,
    "imageUrl" TEXT NOT NULL,
    "imagePublicId" TEXT NOT NULL,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "past_papers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "past_papers_subjectId_idx" ON "past_papers"("subjectId");

-- CreateIndex
CREATE INDEX "past_papers_examYear_idx" ON "past_papers"("examYear");

-- AddForeignKey
ALTER TABLE "past_papers" ADD CONSTRAINT "past_papers_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
