import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT, Prisma, PrismaClient } from "@indiebar/database";

type VenueAnnouncementRecord =
  Prisma.VenueAnnouncementGetPayload<Prisma.VenueAnnouncementDefaultArgs>;
type VenueAnnouncementListRecord = Prisma.VenueAnnouncementGetPayload<{
  include: {
    acknowledgements: { select: { id: true } };
    _count: { select: { acknowledgements: true } };
  };
}>;

type AnnouncementContent = {
  title: string;
  body: string;
  eventDate: Date | null;
  eventTime: string | null;
  externalUrl: string | null;
};

@Injectable()
export class AnnouncementsRepository {
  constructor(@Inject(DATABASE_CLIENT) private readonly database: PrismaClient) {}

  findForVenue(
    userId: string,
    companyId: string,
    venueId: string,
  ): Promise<VenueAnnouncementListRecord[]> {
    return this.database.venueAnnouncement.findMany({
      where: { companyId, venueId },
      include: {
        acknowledgements: { where: { userId }, select: { id: true } },
        _count: { select: { acknowledgements: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  }

  async listAcknowledgements(
    id: string,
    companyId: string,
    venueId: string,
  ): Promise<Array<{ userId: string; fullName: string }> | null> {
    const announcement = await this.database.venueAnnouncement.findFirst({
      where: { id, companyId, venueId },
      select: {
        acknowledgements: {
          select: { userId: true, user: { select: { profile: { select: { fullName: true } } } } },
          orderBy: [{ acknowledgedAt: "asc" }, { userId: "asc" }],
        },
      },
    });
    if (!announcement) return null;
    return announcement.acknowledgements
      .map(({ userId, user }) => ({
        userId,
        fullName: user.profile?.fullName ?? "Сотрудник недоступен",
      }))
      .sort((left, right) => left.fullName.localeCompare(right.fullName, "ru"));
  }

  async acknowledge(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
  ): Promise<"created" | "existing" | "author" | "not-found"> {
    return this.database.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ authorUserId: string | null }>>(Prisma.sql`
        SELECT "authorUserId"
        FROM "venue_announcements"
        WHERE "id" = ${id}::uuid AND "companyId" = ${companyId}::uuid AND "venueId" = ${venueId}::uuid
        FOR UPDATE
      `);
      const announcement = locked[0];
      if (!announcement) return "not-found";
      if (announcement.authorUserId === userId) return "author";
      const result = await transaction.venueAnnouncementAcknowledgement.createMany({
        data: [{ announcementId: id, userId }],
        skipDuplicates: true,
      });
      return result.count ? "created" : "existing";
    });
  }

  create(
    userId: string,
    companyId: string,
    venueId: string,
    content: AnnouncementContent,
  ): Promise<VenueAnnouncementRecord> {
    return this.database.$transaction(async (transaction) => {
      const announcement = await transaction.venueAnnouncement.create({
        data: { ...content, authorUserId: userId, companyId, venueId },
      });
      await this.writeAuditEvent(transaction, {
        eventType: "venue_announcement.created",
        userId,
        companyId,
        venueId,
        announcement,
      });
      return announcement;
    });
  }

  update(
    id: string,
    userId: string,
    companyId: string,
    venueId: string,
    content: AnnouncementContent,
  ): Promise<VenueAnnouncementRecord | null> {
    return this.database.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id"
        FROM "venue_announcements"
        WHERE "id" = ${id}::uuid AND "companyId" = ${companyId}::uuid AND "venueId" = ${venueId}::uuid
        FOR UPDATE
      `);
      if (!locked.length) return null;
      const current = await transaction.venueAnnouncement.findFirst({
        where: { id, companyId, venueId },
      });
      if (!current) return null;

      const contentChanged =
        current.title !== content.title ||
        current.body !== content.body ||
        current.eventDate?.getTime() !== content.eventDate?.getTime() ||
        current.eventTime !== content.eventTime ||
        current.externalUrl !== content.externalUrl;
      const result = await transaction.venueAnnouncement.updateMany({
        where: { id, companyId, venueId },
        data: content,
      });
      if (!result.count) return null;
      if (contentChanged) {
        await transaction.venueAnnouncementAcknowledgement.deleteMany({
          where: { announcementId: id },
        });
      }

      const announcement = await transaction.venueAnnouncement.findFirstOrThrow({
        where: { id, companyId, venueId },
      });
      await this.writeAuditEvent(transaction, {
        eventType: "venue_announcement.updated",
        userId,
        companyId,
        venueId,
        announcement,
      });
      return announcement;
    });
  }

  delete(id: string, userId: string, companyId: string, venueId: string): Promise<boolean> {
    return this.database.$transaction(async (transaction) => {
      const announcement = await transaction.venueAnnouncement.findFirst({
        where: { id, companyId, venueId },
      });
      if (!announcement) return false;

      const result = await transaction.venueAnnouncement.deleteMany({
        where: { id, companyId, venueId },
      });
      if (!result.count) return false;

      await this.writeAuditEvent(transaction, {
        eventType: "venue_announcement.deleted",
        userId,
        companyId,
        venueId,
        announcement,
      });
      return true;
    });
  }

  private writeAuditEvent(
    transaction: Prisma.TransactionClient,
    input: {
      eventType: string;
      userId: string;
      companyId: string;
      venueId: string;
      announcement: VenueAnnouncementRecord;
    },
  ): Promise<unknown> {
    return transaction.auditEvent.create({
      data: {
        eventType: input.eventType,
        actorType: "USER",
        actorId: input.userId,
        companyId: input.companyId,
        venueId: input.venueId,
        entityType: "VENUE_ANNOUNCEMENT",
        entityId: input.announcement.id,
        metadata: { name: input.announcement.title },
      },
    });
  }
}
