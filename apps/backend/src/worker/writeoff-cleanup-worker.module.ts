import { Module } from "@nestjs/common";
import { WriteoffsModule } from "@indiebar/backend-products";
import { WriteoffCleanupProcessor } from "./writeoff-cleanup.processor.js";

@Module({ imports: [WriteoffsModule], providers: [WriteoffCleanupProcessor] })
export class WriteoffCleanupWorkerModule {}
