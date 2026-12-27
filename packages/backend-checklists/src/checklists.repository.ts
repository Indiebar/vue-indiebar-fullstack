import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT, Prisma, PrismaClient } from "@indiebar/database";

type ChecklistRecord = Prisma.VenueChecklistGetPayload<Prisma.VenueChecklistDefaultArgs>;
type ChecklistContent = { title: string; steps: { id: string; text: string }[] };
type ChecklistStepChange = { stepId: string; completed: boolean };

@Injectable()
export class ChecklistsRepository {
  constructor(@Inject(DATABASE_CLIENT) private readonly database: PrismaClient) {}

  findForVenue(companyId: string, venueId: string): Promise<ChecklistRecord[]> {
    return this.database.venueChecklist.findMany({
      where: { companyId, venueId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
  }

  create(userId: string, companyId: string, venueId: string, content: ChecklistContent) {
    return this.database.$transaction(async (transaction) => {
      await this.lockVenue(transaction, companyId, venueId);
      const { _min } = await transaction.venueChecklist.aggregate({
        where: { companyId, venueId },
        _min: { position: true },
      });
      const checklist = await transaction.venueChecklist.create({
        data: {
          ...content,
          steps: content.steps as Prisma.InputJsonValue,
          position: (_min.position ?? 0) - 1,
          authorUserId: userId,
          companyId,
          venueId,
        },
      });
      await this.writeAuditEvent(
        transaction,
        "venue_checklist.created",
        userId,
        companyId,
        venueId,
        checklist,
      );
      return checklist;
    });
  }

  update(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
    content: ChecklistContent,
  ) {
    return this.database.$transaction(async (transaction) => {
      await this.lockVenue(transaction, companyId, venueId);
      const current = await transaction.venueChecklist.findFirst({
        where: { id, companyId, venueId },
      });
      if (!current) return null;

      const currentSteps = this.readSteps(current);
      const currentStepsById = new Map(currentSteps.map((step) => [step.id, step]));
      const incomingStepsById = new Map(content.steps.map((step) => [step.id, step]));
      if (incomingStepsById.size !== content.steps.length) return null;

      const steps = content.steps.map((step) => {
        const previous = currentStepsById.get(step.id);
        return previous?.text === step.text
          ? previous
          : { id: globalThis.crypto.randomUUID(), text: step.text };
      });
      const retainedStepIds = new Set(steps.map((step) => step.id));
      const result = await transaction.venueChecklist.updateMany({
        where: { id, companyId, venueId },
        data: { title: content.title, steps: steps as Prisma.InputJsonValue },
      });
      if (!result.count) return null;
      const progressRows = await transaction.venueChecklistProgress.findMany({
        where: { checklistId: id },
        select: { id: true, completedStepIds: true },
      });
      for (const progress of progressRows) {
        const completedStepIds = progress.completedStepIds.filter((stepId) =>
          retainedStepIds.has(stepId),
        );
        if (completedStepIds.length !== progress.completedStepIds.length) {
          await transaction.venueChecklistProgress.update({
            where: { id: progress.id },
            data: { completedStepIds },
          });
        }
      }
      const checklist = await transaction.venueChecklist.findFirstOrThrow({
        where: { id, companyId, venueId },
      });
      await this.writeAuditEvent(
        transaction,
        "venue_checklist.updated",
        userId,
        companyId,
        venueId,
        checklist,
      );
      return checklist;
    });
  }

  async findForWorkspace(
    id: string,
    companyId: string,
    venueId: string,
  ): Promise<ChecklistRecord | null> {
    return this.database.venueChecklist.findFirst({ where: { id, companyId, venueId } });
  }

  reorder(
    userId: string,
    companyId: string,
    venueId: string,
    checklistIds: string[],
  ): Promise<boolean> {
    return this.database.$transaction(async (transaction) => {
      await this.lockVenue(transaction, companyId, venueId);
      const current = await transaction.venueChecklist.findMany({
        where: { companyId, venueId },
        select: { id: true, title: true, position: true },
      });
      if (
        current.length !== checklistIds.length ||
        new Set(checklistIds).size !== checklistIds.length ||
        checklistIds.some((id) => !current.some((checklist) => checklist.id === id))
      ) {
        return false;
      }

      const currentById = new Map(current.map((checklist) => [checklist.id, checklist]));
      for (const [position, id] of checklistIds.entries()) {
        const checklist = currentById.get(id);
        if (!checklist || checklist.position === position) continue;
        await transaction.venueChecklist.update({ where: { id }, data: { position } });
        await this.writeAuditEvent(
          transaction,
          "venue_checklist.updated",
          userId,
          companyId,
          venueId,
          checklist,
        );
      }
      return true;
    });
  }

  async updateProgress(
    userId: string,
    checklistId: string,
    companyId: string,
    venueId: string,
    changes: ChecklistStepChange[],
  ) {
    return this.database.$transaction(async (transaction) => {
      const checklistRows = await transaction.$queryRaw<Array<{ steps: Prisma.JsonValue }>>`
        SELECT "steps"
        FROM "venue_checklists"
        WHERE "id" = ${checklistId}::uuid
          AND "companyId" = ${companyId}::uuid
          AND "venueId" = ${venueId}::uuid
        FOR SHARE
      `;
      const checklist = checklistRows[0];
      if (!checklist) return null;
      const steps = checklist.steps as unknown as { id: string; text: string }[];
      const stepIds = new Set(steps.map((step) => step.id));
      if (changes.some((change) => !stepIds.has(change.stepId))) return false;

      const progress = await transaction.venueChecklistProgress.upsert({
        where: { checklistId_userId: { checklistId, userId } },
        create: { checklistId, userId, completedStepIds: [] },
        update: {},
      });
      for (const change of changes) {
        await transaction.$executeRaw`
          UPDATE "venue_checklist_progress"
          SET "completedStepIds" = CASE
                WHEN ${change.completed} THEN CASE
                  WHEN ${change.stepId} = ANY("completedStepIds") THEN "completedStepIds"
                  ELSE array_append("completedStepIds", ${change.stepId})
                END
                ELSE array_remove("completedStepIds", ${change.stepId})
              END,
              "updatedAt" = NOW()
          WHERE "id" = ${progress.id}::uuid
        `;
      }
      return transaction.venueChecklistProgress.findUniqueOrThrow({
        where: { id: progress.id },
        select: { completedStepIds: true },
      });
    });
  }

  async getProgress(userId: string, checklistId: string) {
    const progress = await this.database.venueChecklistProgress.findUnique({
      where: { checklistId_userId: { checklistId, userId } },
      select: { completedStepIds: true },
    });
    return progress?.completedStepIds ?? [];
  }

  async resetProgress(userId: string, checklistId: string): Promise<void> {
    await this.database.venueChecklistProgress.deleteMany({ where: { userId, checklistId } });
  }

  private readSteps(checklist: ChecklistRecord): { id: string; text: string }[] {
    return checklist.steps as unknown as { id: string; text: string }[];
  }

  delete(id: string, userId: string, companyId: string, venueId: string): Promise<boolean> {
    return this.database.$transaction(async (transaction) => {
      await this.lockVenue(transaction, companyId, venueId);
      const checklist = await transaction.venueChecklist.findFirst({
        where: { id, companyId, venueId },
      });
      if (!checklist) return false;
      const result = await transaction.venueChecklist.deleteMany({
        where: { id, companyId, venueId },
      });
      if (!result.count) return false;
      await this.writeAuditEvent(
        transaction,
        "venue_checklist.deleted",
        userId,
        companyId,
        venueId,
        checklist,
      );
      return true;
    });
  }

  private writeAuditEvent(
    transaction: Prisma.TransactionClient,
    eventType: string,
    userId: string,
    companyId: string,
    venueId: string,
    checklist: { id: string; title: string },
  ): Promise<unknown> {
    return transaction.auditEvent.create({
      data: {
        eventType,
        actorType: "USER",
        actorId: userId,
        companyId,
        venueId,
        entityType: "VENUE_CHECKLIST",
        entityId: checklist.id,
        metadata: { name: checklist.title },
      },
    });
  }

  private async lockVenue(
    transaction: Prisma.TransactionClient,
    companyId: string,
    venueId: string,
  ): Promise<void> {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "venues"
      WHERE "id" = ${venueId}::uuid AND "companyId" = ${companyId}::uuid
      FOR UPDATE
    `;
  }
}
