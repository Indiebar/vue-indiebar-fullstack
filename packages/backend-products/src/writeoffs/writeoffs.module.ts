import { Module } from "@nestjs/common";
import { OrganizationsModule } from "@indiebar/backend-organizations";
import { WriteoffsService } from "./writeoffs.service.js";
import { WriteoffCleanupService } from "./writeoff-cleanup.service.js";

@Module({
  imports: [OrganizationsModule],
  providers: [WriteoffsService, WriteoffCleanupService],
  exports: [WriteoffsService, WriteoffCleanupService],
})
export class WriteoffsModule {}
