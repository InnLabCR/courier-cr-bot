-- AlterTable
ALTER TABLE "ConversationMessage" ADD COLUMN     "cacheReadTokens" INTEGER,
ADD COLUMN     "cacheWriteTokens" INTEGER,
ADD COLUMN     "inputTokens" INTEGER,
ADD COLUMN     "latencyMs" INTEGER,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "outputTokens" INTEGER,
ADD COLUMN     "toolsUsed" TEXT;

-- AlterTable
ALTER TABLE "ConversationSession" ADD COLUMN     "privacyNoticeAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "DeletionLog" (
    "id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "messages" INTEGER NOT NULL,
    "sessions" INTEGER NOT NULL,
    "escalations" INTEGER NOT NULL,
    "surveys" INTEGER NOT NULL DEFAULT 0,
    "packages" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeletionLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConversationMessage_createdAt_idx" ON "ConversationMessage"("createdAt");
