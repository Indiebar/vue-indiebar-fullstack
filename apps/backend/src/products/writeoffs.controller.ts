import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiProperty,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { CurrentUser, SessionGuard, type AuthenticatedUser } from "@indiebar/backend-identity";
import { ProductWriteoffReason, type ProductType } from "@indiebar/database";
import { WriteoffsService, type WriteoffContext } from "@indiebar/backend-products";
import { WriteoffExportService } from "@indiebar/backend-exports";
import {
  CurrentWorkspace,
  RequirePermissions,
  RequireWorkspaceMembership,
  WorkspacePermissionGuard,
} from "../organizations/workspace-permission.guard.js";
import type { WorkspaceSummary } from "@indiebar/backend-organizations";

const productTypes = ["INGREDIENT", "PREPARATION", "GARNISH", "COCKTAIL"] as const;

export class WriteoffRowHttpDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: "0.125", description: "Положительное число с точностью до 3 знаков" })
  @IsString()
  @MinLength(1)
  @MaxLength(13)
  quantity!: string;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  unitId!: string;

  @ApiProperty({ enum: ProductWriteoffReason })
  @IsEnum(ProductWriteoffReason)
  reason!: ProductWriteoffReason;

  @ApiProperty({ required: false, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class CreateWriteoffsHttpDto {
  @ApiProperty({ type: [WriteoffRowHttpDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WriteoffRowHttpDto)
  items!: WriteoffRowHttpDto[];
}

export class UpdateWriteoffHttpDto {
  @ApiProperty({
    required: false,
    format: "uuid",
    description: "Необязательно, если связанный продукт удалён",
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiProperty({ example: "0.125", description: "Положительное число с точностью до 3 знаков" })
  @IsString()
  @MinLength(1)
  @MaxLength(13)
  quantity!: string;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  unitId!: string;

  @ApiProperty({ enum: ProductWriteoffReason })
  @IsEnum(ProductWriteoffReason)
  reason!: ProductWriteoffReason;

  @ApiProperty({ required: false, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class ListWriteoffsHttpDto {
  @ApiProperty({ minimum: 2000, maximum: 9999 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(9999)
  year!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @ApiProperty({ required: false, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiProperty({ required: false, enum: ProductWriteoffReason })
  @IsOptional()
  @IsEnum(ProductWriteoffReason)
  reason?: ProductWriteoffReason;

  @ApiProperty({ required: false, enum: productTypes })
  @IsOptional()
  @IsIn(productTypes)
  type?: ProductType;

  @ApiProperty({ required: false, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiProperty({ required: false, format: "date-time" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiProperty({ required: false, format: "date-time" })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiProperty({ required: false, type: Number, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiProperty({ required: false, type: Number, enum: [10, 20, 30], default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([10, 20, 30])
  limit = 20;
}

export class WriteoffExportHttpDto {
  @ApiProperty({ format: "date", example: "2026-12-01" })
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/u)
  from!: string;

  @ApiProperty({ format: "date", example: "2026-12-31" })
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/u)
  to!: string;
}

export class WriteoffProductSearchQueryHttpDto {
  @ApiProperty({ minLength: 2, maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  query!: string;
}

export class WriteoffResponseHttpDto {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({ format: "uuid", nullable: true }) productId!: string | null;
  @ApiProperty() productName!: string;
  @ApiProperty({ enum: productTypes }) productType!: ProductType;
  @ApiProperty({ type: String, nullable: true }) categoryName!: string | null;
  @ApiProperty() quantity!: string;
  @ApiProperty({ format: "uuid" }) unitId!: string;
  @ApiProperty() unitLabel!: string;
  @ApiProperty({ enum: ProductWriteoffReason }) reason!: ProductWriteoffReason;
  @ApiProperty({ type: String, nullable: true }) comment!: string | null;
  @ApiProperty({ format: "date-time" }) createdAt!: string;
  @ApiProperty() canEdit!: boolean;
  @ApiProperty() canDelete!: boolean;
}

export class WriteoffPageHttpDto {
  @ApiProperty({ type: [WriteoffResponseHttpDto] }) items!: WriteoffResponseHttpDto[];
  @ApiProperty() totalRecords!: number;
}

export class WriteoffUnitHttpDto {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty() label!: string;
}

export class WriteoffOptionsHttpDto {
  @ApiProperty({ type: [WriteoffUnitHttpDto] }) units!: WriteoffUnitHttpDto[];
  @ApiProperty({ enum: ProductWriteoffReason, isArray: true }) reasons!: ProductWriteoffReason[];
  @ApiProperty({ type: [String] }) categories!: string[];
  @ApiProperty() timeZone!: string;
  @ApiProperty() year!: number;
  @ApiProperty() month!: number;
}

export class WriteoffProductSearchHttpDto {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({ enum: productTypes }) type!: ProductType;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: ["ACTIVE", "ARCHIVED"] }) status!: "ACTIVE" | "ARCHIVED";
  @ApiProperty({ type: String, nullable: true }) categoryName!: string | null;
}

@ApiTags("writeoffs")
@ApiParam({ name: "companyId", format: "uuid" })
@ApiParam({ name: "venueId", format: "uuid" })
@ApiNotFoundResponse({ description: "Рабочее пространство или списание недоступны" })
@ApiBadRequestResponse({ description: "Некорректный фильтр или данные списания" })
@Controller("organizations/companies/:companyId/venues/:venueId/writeoffs")
@UseGuards(SessionGuard, WorkspacePermissionGuard)
@RequireWorkspaceMembership()
export class WriteoffsController {
  constructor(
    private readonly service: WriteoffsService,
    private readonly exporter: WriteoffExportService,
  ) {}

  @Get("options")
  @ApiOperation({ summary: "Получить справочники журнала списаний" })
  @ApiOkResponse({ type: WriteoffOptionsHttpDto })
  options(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
  ) {
    return this.service.options(context(user, companyId, venueId));
  }

  @Get("products")
  @ApiOperation({ summary: "Найти продукцию для списания" })
  @ApiQuery({ name: "query", required: true, minLength: 2, maxLength: 100 })
  @ApiOkResponse({ type: [WriteoffProductSearchHttpDto] })
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Query() query: WriteoffProductSearchQueryHttpDto,
  ) {
    return this.service.search(context(user, companyId, venueId), query.query);
  }

  @Get("export/pdf")
  @RequirePermissions("export_data")
  @ApiOperation({ summary: "Скачать PDF журнала списаний за период" })
  @ApiQuery({ name: "from", required: true, type: String, format: "date" })
  @ApiQuery({ name: "to", required: true, type: String, format: "date" })
  @ApiOkResponse({
    description: "PDF выбранного периода",
    content: { "application/pdf": { schema: { type: "string", format: "binary" } } },
  })
  async exportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentWorkspace() workspace: WorkspaceSummary,
    @Query() query: WriteoffExportHttpDto,
  ) {
    const result = await this.exporter.render(
      context(user, workspace.company.id, workspace.venue.id),
      workspace.venue.name,
      query.from,
      query.to,
    );
    return new StreamableFile(result.buffer, {
      type: result.contentType,
      disposition: `attachment; filename="${result.fileName}"`,
    });
  }

  @Get()
  @ApiOperation({ summary: "Получить страницу журнала списаний" })
  @ApiOkResponse({ type: WriteoffPageHttpDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Query() query: ListWriteoffsHttpDto,
  ) {
    return this.service.list(context(user, companyId, venueId), query);
  }

  @Post()
  @ApiOperation({ summary: "Создать несколько строк списания атомарно" })
  @ApiCreatedResponse({ type: [WriteoffResponseHttpDto] })
  @ApiBody({ type: CreateWriteoffsHttpDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Body() input: CreateWriteoffsHttpDto,
  ) {
    return this.service.create(context(user, companyId, venueId), input.items);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Изменить строку текущего месяца" })
  @ApiOkResponse({ type: WriteoffResponseHttpDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() input: UpdateWriteoffHttpDto,
  ) {
    return this.service.update(context(user, companyId, venueId), id, input);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Удалить строку текущего месяца" })
  @ApiOkResponse({ schema: { type: "object", properties: { accepted: { type: "boolean" } } } })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("companyId", new ParseUUIDPipe()) companyId: string,
    @Param("venueId", new ParseUUIDPipe()) venueId: string,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.service.remove(context(user, companyId, venueId), id);
  }
}

function context(user: AuthenticatedUser, companyId: string, venueId: string): WriteoffContext {
  return { userId: user.id, companyId, venueId };
}
