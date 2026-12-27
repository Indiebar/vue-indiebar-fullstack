import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ChecklistsRepository } from "./checklists.repository.js";

export type VenueChecklistStep = { id: string; text: string };

export type VenueChecklist = {
  id: string;
  title: string;
  steps: VenueChecklistStep[];
  createdAt: Date;
  updatedAt: Date;
};

type ChecklistInput = { title: string; steps: VenueChecklistStep[] };
type ChecklistStepChange = { stepId: string; completed: boolean };

@Injectable()
export class ChecklistsService {
  constructor(private readonly checklists: ChecklistsRepository) {}

  async list(companyId: string, venueId: string): Promise<VenueChecklist[]> {
    const checklists = await this.checklists.findForVenue(companyId, venueId);
    return checklists.map((checklist) => ({
      ...checklist,
      steps: checklist.steps as unknown as VenueChecklistStep[],
    }));
  }

  create(userId: string, companyId: string, venueId: string, input: ChecklistInput) {
    const normalized = this.normalize(input);
    return this.checklists.create(userId, companyId, venueId, {
      ...normalized,
      steps: normalized.steps.map((step) => ({
        id: globalThis.crypto.randomUUID(),
        text: step.text,
      })),
    });
  }

  async update(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
    input: ChecklistInput,
  ) {
    const normalized = this.normalize(input);
    if (new Set(normalized.steps.map((step) => step.id)).size !== normalized.steps.length) {
      throw new BadRequestException("Пункты чек-листа должны иметь разные идентификаторы");
    }
    const checklist = await this.checklists.update(id, userId, companyId, venueId, normalized);
    if (!checklist) throw new NotFoundException("Чек-лист не найден");
    return { ...checklist, steps: checklist.steps as unknown as VenueChecklistStep[] };
  }

  async reorder(
    userId: string,
    companyId: string,
    venueId: string,
    checklistIds: string[],
  ): Promise<void> {
    if (new Set(checklistIds).size !== checklistIds.length) {
      throw new BadRequestException("Чек-листы должны иметь разные идентификаторы");
    }
    const updated = await this.checklists.reorder(userId, companyId, venueId, checklistIds);
    if (!updated) throw new BadRequestException("Список чек-листов изменился. Обновите страницу.");
  }

  async delete(id: string, userId: string, companyId: string, venueId: string): Promise<void> {
    const deleted = await this.checklists.delete(id, userId, companyId, venueId);
    if (!deleted) throw new NotFoundException("Чек-лист не найден");
  }

  async getProgress(userId: string, companyId: string, venueId: string, checklistId: string) {
    const checklist = await this.checklists.findForWorkspace(checklistId, companyId, venueId);
    if (!checklist) throw new NotFoundException("Чек-лист не найден");
    return { completedStepIds: await this.checklists.getProgress(userId, checklistId) };
  }

  async updateProgress(
    userId: string,
    companyId: string,
    venueId: string,
    checklistId: string,
    changes: ChecklistStepChange[],
  ) {
    if (new Set(changes.map((change) => change.stepId)).size !== changes.length) {
      throw new BadRequestException("Один пункт чек-листа нельзя изменить дважды за запрос");
    }
    const result = await this.checklists.updateProgress(
      userId,
      checklistId,
      companyId,
      venueId,
      changes,
    );
    if (result === null) throw new NotFoundException("Чек-лист не найден");
    if (result === false) throw new NotFoundException("Пункт чек-листа не найден");
    return result;
  }

  async resetProgress(userId: string, companyId: string, venueId: string, checklistId: string) {
    const checklist = await this.checklists.findForWorkspace(checklistId, companyId, venueId);
    if (!checklist) throw new NotFoundException("Чек-лист не найден");
    await this.checklists.resetProgress(userId, checklistId);
    return { completedStepIds: [] };
  }

  private normalize(input: ChecklistInput): ChecklistInput {
    const title = input.title.trim();
    const steps = input.steps.map((step) => ({ id: step.id, text: step.text.trim() }));
    if (!title) throw new BadRequestException("Укажите название чек-листа");
    if (title.length > 100)
      throw new BadRequestException("Название должно быть не длиннее 100 символов");
    if (!steps.length || steps.some((step) => !step.text))
      throw new BadRequestException("Добавьте непустые пункты чек-листа");
    if (steps.length > 50)
      throw new BadRequestException("В чек-листе может быть не более 50 пунктов");
    if (steps.some((step) => step.text.length > 1000))
      throw new BadRequestException("Пункт не должен превышать 1000 символов");
    return { title, steps };
  }
}
