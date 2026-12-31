import { Module } from "@nestjs/common";
import { OutboxWorkerModule } from "@indiebar/backend-identity";
import { AppModule } from "./app.module.js";
import { IngredientMatchingWorkerModule } from "./worker/ingredient-matching-worker.module.js";
import { ExportWorkerModule } from "@indiebar/backend-exports";
import { CompanyLifecycleWorkerModule } from "./worker/company-lifecycle-worker.module.js";
import { SupportWorkerModule } from "@indiebar/backend-support";
import { ProductAnalyticsWorkerModule } from "@indiebar/backend-analytics";
import { WriteoffCleanupWorkerModule } from "./worker/writeoff-cleanup-worker.module.js";

@Module({
  imports: [
    AppModule,
    OutboxWorkerModule,
    IngredientMatchingWorkerModule,
    ExportWorkerModule,
    CompanyLifecycleWorkerModule,
    SupportWorkerModule,
    ProductAnalyticsWorkerModule,
    WriteoffCleanupWorkerModule,
  ],
})
export class WorkerModule {}
