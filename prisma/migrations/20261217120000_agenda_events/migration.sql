-- CreateEnum
CREATE TYPE "AgendaCategory" AS ENUM ('REUNION', 'VISITA_TERRENO', 'SERVICIO', 'TRAMITE', 'RECORDATORIO', 'OTRO');

-- CreateTable
CREATE TABLE "AgendaEvent" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "AgendaCategory" NOT NULL DEFAULT 'REUNION',
    "date" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "startTime" TEXT,
    "endTime" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgendaEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgendaEvent_date_idx" ON "AgendaEvent"("date");

