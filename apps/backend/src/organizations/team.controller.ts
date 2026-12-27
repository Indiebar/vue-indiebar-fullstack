import { Body, Controller, Delete, Param, Patch, Post, UseGuards } from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { CurrentUser, SessionGuard, type AuthenticatedUser } from "@indiebar/backend-identity";
import { TeamService } from "@indiebar/backend-organizations";
import { RequirePermissions, WorkspacePermissionGuard } from "./workspace-permission.guard.js";
import {
  CreateVenueResponsibilityAreaDto,
  EndTeamMemberDto,
  TeamMemberUpdateResponseDto,
  UpdateTeamMemberDto,
  VenueResponsibilityAreaDeleteResponseDto,
  VenueResponsibilityAreaUpdateResponseDto,
} from "./team.dto.js";

@ApiTags("team")
@Controller()
@UseGuards(SessionGuard, WorkspacePermissionGuard)
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Patch("organizations/companies/:companyId/venues/:venueId/team/:membershipId")
  @RequirePermissions("manage_team")
  @ApiOperation({ summary: "Изменить сотрудника и его зоны ответственности" })
  @ApiParam({ name: "companyId", format: "uuid" })
  @ApiParam({ name: "venueId", format: "uuid" })
  @ApiParam({ name: "membershipId", format: "uuid" })
  @ApiOkResponse({
    type: TeamMemberUpdateResponseDto,
    description: "Должность, разрешения и зоны ответственности сохранены",
  })
  @ApiForbiddenResponse({ description: "Нет полномочий для выбранного изменения" })
  @ApiNotFoundResponse({ description: "Сотрудник или заведение не найдены" })
  @ApiConflictResponse({ description: "Изменение нарушает правила команды или управления" })
  updateMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId") companyId: string,
    @Param("venueId") venueId: string,
    @Param("membershipId") membershipId: string,
    @Body() body: UpdateTeamMemberDto,
  ): Promise<TeamMemberUpdateResponseDto> {
    return this.team.updateMember(user.id, companyId, venueId, membershipId, {
      role: body.role,
      permissions: body.permissions,
      hasFullManagementPackage: body.hasFullManagementPackage,
      responsibilityAreaIds: body.responsibilityAreaIds,
    });
  }

  @Post("organizations/companies/:companyId/venues/:venueId/team/responsibility-areas")
  @RequirePermissions("manage_team")
  @ApiOperation({ summary: "Создать зону ответственности заведения" })
  @ApiOkResponse({ type: VenueResponsibilityAreaUpdateResponseDto })
  createResponsibilityArea(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId") companyId: string,
    @Param("venueId") venueId: string,
    @Body() body: CreateVenueResponsibilityAreaDto,
  ): Promise<VenueResponsibilityAreaUpdateResponseDto> {
    return this.team.createResponsibilityArea(user.id, companyId, venueId, body.name);
  }

  @Patch("organizations/companies/:companyId/venues/:venueId/team/responsibility-areas/:areaId")
  @RequirePermissions("manage_team")
  @ApiOperation({ summary: "Переименовать зону ответственности заведения" })
  @ApiOkResponse({ type: VenueResponsibilityAreaUpdateResponseDto })
  renameResponsibilityArea(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId") companyId: string,
    @Param("venueId") venueId: string,
    @Param("areaId") areaId: string,
    @Body() body: CreateVenueResponsibilityAreaDto,
  ): Promise<VenueResponsibilityAreaUpdateResponseDto> {
    return this.team.renameResponsibilityArea(user.id, companyId, venueId, areaId, body.name);
  }

  @Delete("organizations/companies/:companyId/venues/:venueId/team/responsibility-areas/:areaId")
  @RequirePermissions("manage_team")
  @ApiOperation({ summary: "Удалить пользовательскую зону ответственности заведения" })
  @ApiOkResponse({ type: VenueResponsibilityAreaDeleteResponseDto })
  deleteResponsibilityArea(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId") companyId: string,
    @Param("venueId") venueId: string,
    @Param("areaId") areaId: string,
  ): Promise<VenueResponsibilityAreaDeleteResponseDto> {
    return this.team.deleteResponsibilityArea(user.id, companyId, venueId, areaId);
  }

  @Post("organizations/companies/:companyId/venues/:venueId/team/:membershipId/end")
  @RequirePermissions("manage_team")
  @ApiOperation({ summary: "Завершить период членства сотрудника" })
  @ApiParam({ name: "companyId", format: "uuid" })
  @ApiParam({ name: "venueId", format: "uuid" })
  @ApiParam({ name: "membershipId", format: "uuid" })
  @ApiOkResponse({ type: TeamMemberUpdateResponseDto })
  endMembership(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId") companyId: string,
    @Param("venueId") venueId: string,
    @Param("membershipId") membershipId: string,
    @Body() body: EndTeamMemberDto,
  ): Promise<TeamMemberUpdateResponseDto> {
    return this.team.endMembership(
      user.id,
      companyId,
      venueId,
      membershipId,
      body.terminationDate,
      body.taskTransfers,
    );
  }
}
