import { Module } from "@nestjs/common";
import { ScheduleExportService } from "./schedule-export.service.js";
import { AttendanceService } from "./attendance.service.js";
import { SchedulesService } from "./schedules.service.js";

@Module({
  providers: [SchedulesService, ScheduleExportService, AttendanceService],
  exports: [SchedulesService, ScheduleExportService, AttendanceService],
})
export class SchedulesModule {}
