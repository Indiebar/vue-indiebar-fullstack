import { Module } from "@nestjs/common";
import { IdentityModule } from "@indiebar/backend-identity";
import { OrganizationsModule } from "@indiebar/backend-organizations";
import { RemindersModule } from "@indiebar/backend-reminders";
import { RemindersController } from "./reminders.controller.js";
import { WorkTasksController } from "./work-tasks.controller.js";

@Module({
  imports: [IdentityModule, OrganizationsModule, RemindersModule],
  controllers: [RemindersController, WorkTasksController],
})
export class RemindersApiModule {}
