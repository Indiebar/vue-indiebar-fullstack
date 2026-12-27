import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { CurrentUser, SessionGuard, type AuthenticatedUser } from "@indiebar/backend-identity";
import { OrganizationsService, type WorkspaceSummary } from "@indiebar/backend-organizations";
import { ChecklistsService } from "@indiebar/backend-checklists";
import {
  SaveVenueChecklistDto,
  ReorderVenueChecklistsDto,
  UpdateVenueChecklistProgressDto,
  VenueChecklistDto,
  VenueChecklistProgressDto,
} from "./checklists.dto.js";

@ApiTags("checklists")
@Controller("organizations/companies/:companyId/venues/:venueId/checklists")
@UseGuards(SessionGuard)
@ApiParam({ name: "companyId", format: "uuid" })
@ApiParam({ name: "venueId", format: "uuid" })
export class ChecklistsController {
  constructor(
    private readonly checklists: ChecklistsService,
    private readonly organizations: OrganizationsService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Получить чек-листы заведения" })
  @ApiOkResponse({ type: [VenueChecklistDto] })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
  ) {
    await this.requireWorkspace(user.id, companyId, venueId);
    return this.checklists.list(companyId, venueId);
  }

  @Get(":checklistId/progress")
  @ApiOperation({ summary: "Получить личные отметки чек-листа" })
  @ApiParam({ name: "checklistId", format: "uuid" })
  @ApiOkResponse({ type: VenueChecklistProgressDto })
  async getProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("checklistId", new ParseUUIDPipe()) checklistId: string,
  ) {
    const workspace = await this.requireWorkspace(user.id, companyId, venueId);
    this.requirePersonalChecklistRole(workspace);
    return this.checklists.getProgress(user.id, companyId, venueId, checklistId);
  }

  @Patch(":checklistId/progress")
  @ApiOperation({ summary: "Изменить личные отметки пунктов чек-листа" })
  @ApiParam({ name: "checklistId", format: "uuid" })
  @ApiOkResponse({ type: VenueChecklistProgressDto })
  async updateProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("checklistId", new ParseUUIDPipe()) checklistId: string,
    @Body() body: UpdateVenueChecklistProgressDto,
  ) {
    const workspace = await this.requireWorkspace(user.id, companyId, venueId);
    this.requirePersonalChecklistRole(workspace);
    return this.checklists.updateProgress(user.id, companyId, venueId, checklistId, body.changes);
  }

  @Delete(":checklistId/progress")
  @ApiOperation({ summary: "Сбросить личные отметки чек-листа" })
  @ApiParam({ name: "checklistId", format: "uuid" })
  @ApiOkResponse({ type: VenueChecklistProgressDto })
  async resetProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("checklistId", new ParseUUIDPipe()) checklistId: string,
  ) {
    const workspace = await this.requireWorkspace(user.id, companyId, venueId);
    this.requirePersonalChecklistRole(workspace);
    return this.checklists.resetProgress(user.id, companyId, venueId, checklistId);
  }

  @Post()
  @ApiOperation({ summary: "Создать чек-лист заведения" })
  @ApiCreatedResponse({ type: VenueChecklistDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Body() body: SaveVenueChecklistDto,
  ) {
    await this.requireWorkspace(user.id, companyId, venueId, true);
    return this.checklists.create(user.id, companyId, venueId, body);
  }

  @Patch(":checklistId")
  @ApiOperation({ summary: "Изменить чек-лист заведения" })
  @ApiParam({ name: "checklistId", format: "uuid" })
  @ApiOkResponse({ type: VenueChecklistDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("checklistId", new ParseUUIDPipe()) checklistId: string,
    @Body() body: SaveVenueChecklistDto,
  ) {
    await this.requireWorkspace(user.id, companyId, venueId, true);
    return this.checklists.update(checklistId, user.id, companyId, venueId, body);
  }

  @Put("order")
  @ApiOperation({ summary: "Изменить порядок чек-листов заведения" })
  @ApiOkResponse({ description: "Порядок чек-листов сохранён" })
  async reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Body() body: ReorderVenueChecklistsDto,
  ) {
    await this.requireWorkspace(user.id, companyId, venueId, true);
    await this.checklists.reorder(user.id, companyId, venueId, body.checklistIds);
    return { success: true };
  }

  @Delete(":checklistId")
  @ApiOperation({ summary: "Удалить чек-лист заведения" })
  @ApiParam({ name: "checklistId", format: "uuid" })
  @ApiOkResponse({ description: "Чек-лист удалён" })
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("checklistId", new ParseUUIDPipe()) checklistId: string,
  ) {
    await this.requireWorkspace(user.id, companyId, venueId, true);
    await this.checklists.delete(checklistId, user.id, companyId, venueId);
    return { success: true };
  }

  private async requireWorkspace(
    userId: string,
    companyId: string,
    venueId: string,
    requireManagement = false,
  ): Promise<WorkspaceSummary> {
    const workspace = await this.organizations.findWorkspaceForUser(userId, companyId, venueId);
    if (!workspace) throw new NotFoundException("Рабочее пространство не найдено");
    if (requireManagement && !workspace.permissions.includes("manage_checklists")) {
      throw new ForbiddenException("Недостаточно прав для управления чек-листами");
    }
    return workspace;
  }

  private requirePersonalChecklistRole(workspace: WorkspaceSummary): void {
    if (workspace.role !== "bartender" && workspace.role !== "senior_bartender") {
      throw new ForbiddenException("Отмечать пункты чек-листа могут только сотрудники заведения");
    }
  }
}
