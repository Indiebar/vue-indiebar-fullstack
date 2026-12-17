import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, SessionGuard, type AuthenticatedUser } from "@indiebar/backend-identity";
import { OrganizationsService } from "@indiebar/backend-organizations";
import { WorkTasksService } from "@indiebar/backend-reminders";
import {
  VenueTimeZoneDto,
  WorkTaskActionDto,
  WorkTaskAvailabilityDto,
  WorkTaskAvailabilityQueryDto,
  WorkTaskDto,
  WorkTaskInputDto,
} from "./work-tasks.dto.js";

@ApiTags("work-tasks")
@Controller("organizations/companies/:companyId/venues/:venueId/work-tasks")
@UseGuards(SessionGuard)
export class WorkTasksController {
  constructor(
    private readonly tasks: WorkTasksService,
    private readonly organizations: OrganizationsService,
  ) {}

  private async scope(user: AuthenticatedUser, companyId: string, venueId: string) {
    const workspace = await this.organizations.findWorkspaceForUser(user.id, companyId, venueId);
    if (!workspace) throw new NotFoundException("Рабочее пространство не найдено");
    return {
      companyId,
      venueId,
      userId: user.id,
      manager: workspace.permissions.includes("manage_work_tasks"),
    };
  }

  @Get("candidates")
  @ApiOkResponse({ type: [Object] })
  async candidates(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
  ) {
    return this.tasks.candidates(await this.scope(user, companyId, venueId));
  }

  @Get("availability")
  @ApiOkResponse({ type: WorkTaskAvailabilityDto })
  async availability(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Query() query: WorkTaskAvailabilityQueryDto,
  ) {
    return this.tasks.availability(
      await this.scope(user, companyId, venueId),
      query.memberId,
      query.date,
    );
  }

  @Get("time-zone")
  @ApiOkResponse({ type: VenueTimeZoneDto })
  async timeZone(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
  ) {
    return this.tasks.timeZone(await this.scope(user, companyId, venueId));
  }

  @Patch("time-zone")
  @ApiOkResponse({ type: VenueTimeZoneDto })
  async setTimeZone(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Body() body: VenueTimeZoneDto,
  ) {
    const workspace = await this.organizations.findWorkspaceForUser(user.id, companyId, venueId);
    if (
      !workspace ||
      workspace.role !== "chef_bartender" ||
      workspace.scope !== "company" ||
      !workspace.permissions.includes("manage_venues")
    )
      throw new ForbiddenException();
    return this.tasks.timeZone(await this.scope(user, companyId, venueId), body.timeZone);
  }

  @Get()
  @ApiOperation({ summary: "Получить рабочие задачи" })
  @ApiOkResponse({ type: [WorkTaskDto] })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
  ) {
    return this.tasks.list(await this.scope(user, companyId, venueId));
  }

  @Post()
  @ApiOperation({ summary: "Создать рабочую задачу" })
  @ApiOkResponse({ type: Object })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Body() body: WorkTaskInputDto,
  ) {
    return this.tasks.save(await this.scope(user, companyId, venueId), body);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Изменить рабочую задачу" })
  @ApiOkResponse({ type: Object })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: WorkTaskInputDto,
  ) {
    return this.tasks.save(await this.scope(user, companyId, venueId), body, id);
  }

  @Post(":id/actions")
  @ApiOperation({ summary: "Выполнить действие с рабочей задачей" })
  @ApiOkResponse({ type: Object })
  async action(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: WorkTaskActionDto,
  ) {
    return this.tasks.action(
      await this.scope(user, companyId, venueId),
      id,
      body.action,
      body.reason,
      body.memberId,
    );
  }
}
