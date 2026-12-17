import { Module } from "@nestjs/common";
import { RemindersRepository } from "./reminders.repository.js";
import { RemindersService } from "./reminders.service.js";
import { WorkTasksService } from "./work-tasks.service.js";

@Module({
  providers: [RemindersRepository, RemindersService, WorkTasksService],
  exports: [RemindersService, WorkTasksService],
})
export class RemindersModule {}
