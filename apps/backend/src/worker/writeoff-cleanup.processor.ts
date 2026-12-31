import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Job, Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { WriteoffCleanupService } from "@indiebar/backend-products";

type WriteoffCleanupJob = { kind: "delete-expired-writeoffs" };

@Injectable()
export class WriteoffCleanupProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WriteoffCleanupProcessor.name);
  private readonly connection: Redis;
  private readonly queue: Queue<WriteoffCleanupJob>;
  private worker?: Worker<WriteoffCleanupJob>;

  constructor(
    config: ConfigService,
    private readonly cleanup: WriteoffCleanupService,
  ) {
    this.connection = new Redis(config.getOrThrow<string>("REDIS_URL"), {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue("indiebar-writeoff-cleanup", { connection: this.connection });
  }

  async onModuleInit() {
    this.worker = new Worker<WriteoffCleanupJob>(
      "indiebar-writeoff-cleanup",
      async (job: Job<WriteoffCleanupJob>) => {
        if (job.data.kind === "delete-expired-writeoffs") {
          const deleted = await this.cleanup.deleteExpiredMonths();
          this.logger.log({ deleted }, "Удалены устаревшие месяцы журнала списаний");
        }
      },
      { connection: this.connection, concurrency: 1 },
    );
    this.worker.on("failed", (job, error) => {
      this.logger.error(
        { jobId: job?.id, errorType: error.constructor.name },
        "Не удалось очистить устаревшие списания",
      );
    });
    await this.queue.upsertJobScheduler(
      "product-writeoffs-monthly-cleanup",
      { pattern: "0 20 4 * * *", tz: "Europe/Moscow" },
      {
        name: "delete-expired-product-writeoffs",
        data: { kind: "delete-expired-writeoffs" },
        opts: {
          attempts: 3,
          backoff: { type: "exponential", delay: 60_000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { age: 7 * 24 * 60 * 60 },
        },
      },
    );
    await this.queue.add(
      "delete-expired-product-writeoffs",
      { kind: "delete-expired-writeoffs" },
      {
        jobId: `startup-writeoff-cleanup-${Date.now()}`,
        attempts: 3,
        backoff: { type: "exponential", delay: 60_000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue.close();
    await this.connection.quit();
  }
}
