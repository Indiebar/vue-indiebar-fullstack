ALTER TYPE "PermissionCode" ADD VALUE 'MANAGE_WORK_TASKS';
ALTER TABLE "venues" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'Europe/Moscow';
CREATE TYPE "WorkTaskAssignment" AS ENUM ('ALL','DATE','SHIFT','MEMBERS');
CREATE TYPE "WorkTaskMode" AS ENUM ('EACH','ONE');
CREATE TYPE "WorkTaskStatus" AS ENUM ('OPEN','COMPLETED','CLOSED');
CREATE TABLE "work_tasks" (
 "id" UUID NOT NULL PRIMARY KEY,
 "companyId" UUID NOT NULL,
 "venueId" UUID NOT NULL,
 "title" VARCHAR(200) NOT NULL,
 "description" TEXT NOT NULL DEFAULT '',
 "assignment" "WorkTaskAssignment" NOT NULL,
 "shiftCode" "ScheduleShiftCode",
 "mode" "WorkTaskMode" NOT NULL,
 "status" "WorkTaskStatus" NOT NULL DEFAULT 'OPEN',
 "dueDate" DATE NOT NULL,
 "dueMinute" INTEGER,
 "timeZone" TEXT NOT NULL,
 "createdBy" UUID NOT NULL,
 "completedAt" TIMESTAMPTZ(6),
 "deletedAt" TIMESTAMPTZ(6),
 "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMPTZ(6) NOT NULL,
 CONSTRAINT "work_tasks_venueId_companyId_fkey" FOREIGN KEY ("venueId","companyId") REFERENCES "venues"("id","companyId") ON DELETE CASCADE
);
CREATE INDEX "work_tasks_companyId_venueId_status_dueDate_idx" ON "work_tasks"("companyId","venueId","status","dueDate");
CREATE TABLE "work_task_recipients" (
 "taskId" UUID NOT NULL REFERENCES "work_tasks"("id") ON DELETE CASCADE,
 "memberId" UUID NOT NULL,
 "completedAt" TIMESTAMPTZ(6),
 "seenVersion" TIMESTAMPTZ(6),
 PRIMARY KEY ("taskId","memberId")
);
CREATE TABLE "work_task_events" (
 "id" UUID NOT NULL PRIMARY KEY,
 "taskId" UUID NOT NULL REFERENCES "work_tasks"("id") ON DELETE CASCADE,
 "actorId" UUID NOT NULL,
 "kind" TEXT NOT NULL,
 "data" JSONB NOT NULL,
 "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "work_task_events_taskId_createdAt_idx" ON "work_task_events"("taskId","createdAt");
