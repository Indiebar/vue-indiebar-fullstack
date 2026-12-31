import { Module } from "@nestjs/common";
import { OrganizationsModule } from "@indiebar/backend-organizations";
import { ProductsModule, ProductExportReadModule } from "@indiebar/backend-products";
import { ExportRepository } from "./export.repository.js";
import { ExportService } from "./export.service.js";
import { ExportRendererService } from "./export-renderer.service.js";
import { ExportCleanupService } from "./export-cleanup.service.js";
import { WriteoffExportService } from "./writeoff-export.service.js";

@Module({
  imports: [OrganizationsModule, ProductExportReadModule, ProductsModule],
  providers: [
    ExportRepository,
    ExportService,
    ExportRendererService,
    ExportCleanupService,
    WriteoffExportService,
  ],
  exports: [
    ExportRepository,
    ExportService,
    ExportRendererService,
    ExportCleanupService,
    WriteoffExportService,
    ProductsModule,
  ],
})
export class ProductExportsModule {}
