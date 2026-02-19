-- CreateEnum
CREATE TYPE "LeadType" AS ENUM ('AUTO', 'HOME', 'LIFE');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'ASSIGNED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "type" "LeadType" NOT NULL,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "assignedTo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Advisor" (
    "id" TEXT NOT NULL,
    "isConnected" BOOLEAN NOT NULL DEFAULT false,
    "dailyQuota" INTEGER NOT NULL,
    "todayAssignedCount" INTEGER NOT NULL DEFAULT 0,
    "activeLeadCount" INTEGER NOT NULL DEFAULT 0,
    "productTypes" "LeadType"[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Advisor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_status_type_createdAt_idx" ON "Lead"("status", "type", "createdAt");

-- CreateIndex
CREATE INDEX "Advisor_isConnected_idx" ON "Advisor"("isConnected");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "Advisor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
