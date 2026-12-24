import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AnnouncementsRepository } from "./announcements.repository.js";

export type VenueAnnouncement = {
  id: string;
  title: string;
  body: string;
  eventDate: string | null;
  eventTime: string | null;
  externalUrl: string | null;
  isAcknowledged: boolean;
  isAuthor: boolean;
  acknowledgementCount: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type VenueAnnouncementAcknowledgement = { userId: string; fullName: string };

type AnnouncementInput = {
  title: string;
  body: string;
  eventDate?: string | null;
  eventTime?: string | null;
  externalUrl?: string | null;
};

@Injectable()
export class AnnouncementsService {
  constructor(private readonly announcements: AnnouncementsRepository) {}

  list(
    userId: string,
    companyId: string,
    venueId: string,
    canManage: boolean,
  ): Promise<VenueAnnouncement[]> {
    return this.announcements
      .findForVenue(userId, companyId, venueId)
      .then((items) => items.map((item) => this.toDto(item, canManage, userId)));
  }

  acknowledgements(
    id: string,
    companyId: string,
    venueId: string,
  ): Promise<VenueAnnouncementAcknowledgement[]> {
    return this.announcements.listAcknowledgements(id, companyId, venueId).then((items) => {
      if (!items) throw new NotFoundException("Объявление не найдено");
      return items;
    });
  }

  async acknowledge(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
  ): Promise<{ isAcknowledged: true }> {
    const result = await this.announcements.acknowledge(id, userId, companyId, venueId);
    if (result === "not-found") throw new NotFoundException("Объявление не найдено");
    if (result === "author") throw new BadRequestException("Автор не подтверждает своё объявление");
    return { isAcknowledged: true };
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
    externalUrl: string | null;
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
    const externalUrl = input.externalUrl?.trim() || null;
    if (externalUrl) {
      if (externalUrl.length > 2048) {
        throw new BadRequestException("Ссылка должна быть не длиннее 2048 символов");
      }
      try {
        const parsed = new URL(externalUrl);
        if (
          !["http:", "https:"].includes(parsed.protocol) ||
          !parsed.hostname ||
          parsed.username ||
          parsed.password
        ) {
          throw new Error();
        }
      } catch {
        throw new BadRequestException(
          "Укажите корректную ссылку HTTP или HTTPS без логина и пароля",
        );
      }
    }
    return {
      title,
      body,
      eventDate: eventDate ? new Date(`${eventDate}T00:00:00.000Z`) : null,
      eventTime,
      externalUrl,
    };
  }

  private toDto(
    item: {
      id: string;
      title: string;
      body: string;
      eventDate: Date | null;
      eventTime: string | null;
      externalUrl: string | null;
      authorUserId?: string | null;
      createdAt: Date;
      updatedAt: Date;
      acknowledgements?: Array<{ id: string }>;
      _count?: { acknowledgements: number };
    },
    canManage = false,
    currentUserId?: string,
  ): VenueAnnouncement {
    return {
      id: item.id,
      title: item.title,
      body: item.body,
      eventDate: item.eventDate?.toISOString().slice(0, 10) ?? null,
      eventTime: item.eventTime,
      externalUrl: item.externalUrl,
      isAcknowledged: Boolean(item.acknowledgements?.length),
      isAuthor: currentUserId !== undefined && item.authorUserId === currentUserId,
      acknowledgementCount: canManage ? (item._count?.acknowledgements ?? 0) : null,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
