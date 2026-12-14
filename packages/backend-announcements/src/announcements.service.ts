import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AnnouncementsRepository } from "./announcements.repository.js";

export type VenueAnnouncement = {
  id: string;
  title: string;
  body: string;
  eventDate: string | null;
  eventTime: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type AnnouncementInput = {
  title: string;
  body: string;
  eventDate?: string | null;
  eventTime?: string | null;
};

@Injectable()
export class AnnouncementsService {
  constructor(private readonly announcements: AnnouncementsRepository) {}

  list(companyId: string, venueId: string): Promise<VenueAnnouncement[]> {
    return this.announcements
      .findForVenue(companyId, venueId)
      .then((items) => items.map((item) => this.toDto(item)));
  }

  create(
    userId: string,
    companyId: string,
    venueId: string,
    input: AnnouncementInput,
  ): Promise<VenueAnnouncement> {
    return this.announcements
      .create(userId, companyId, venueId, this.normalize(input))
      .then((item) => this.toDto(item));
  }

  async update(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
    input: AnnouncementInput,
  ): Promise<VenueAnnouncement> {
    const announcement = await this.announcements.update(
      id,
      userId,
      companyId,
      venueId,
      this.normalize(input),
    );
    if (!announcement) throw new NotFoundException("Объявление не найдено");
    return this.toDto(announcement);
  }

  async delete(id: string, userId: string, companyId: string, venueId: string): Promise<void> {
    const deleted = await this.announcements.delete(id, userId, companyId, venueId);
    if (!deleted) throw new NotFoundException("Объявление не найдено");
  }

  private normalize(input: AnnouncementInput): {
    title: string;
    body: string;
    eventDate: Date | null;
    eventTime: string | null;
  } {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title) throw new BadRequestException("Укажите заголовок объявления");
    if (!body) throw new BadRequestException("Введите текст объявления");
    if (title.length > 100)
      throw new BadRequestException("Заголовок должен быть не длиннее 100 символов");
    if (body.length > 1000)
      throw new BadRequestException("Текст должен быть не длиннее 1000 символов");
    const eventDate = input.eventDate || null;
    const eventTime = input.eventTime || null;
    if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      throw new BadRequestException("Укажите корректную дату события");
    }
    if (eventDate) {
      const parsed = new Date(`${eventDate}T00:00:00.000Z`);
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== eventDate) {
        throw new BadRequestException("Укажите корректную дату события");
      }
    }
    if (eventTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)) {
      throw new BadRequestException("Укажите корректное время события");
    }
    return {
      title,
      body,
      eventDate: eventDate ? new Date(`${eventDate}T00:00:00.000Z`) : null,
      eventTime,
    };
  }

  private toDto(
    item: Awaited<ReturnType<AnnouncementsRepository["findForVenue"]>>[number],
  ): VenueAnnouncement {
    return {
      id: item.id,
      title: item.title,
      body: item.body,
      eventDate: item.eventDate?.toISOString().slice(0, 10) ?? null,
      eventTime: item.eventTime,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
