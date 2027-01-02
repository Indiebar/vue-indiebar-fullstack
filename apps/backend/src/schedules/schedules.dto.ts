import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ArrayUnique,
  IsDateString,
  IsDefined,
  IsIn,
  IsInt,
  IsOptional,
  IsBoolean,
  Matches,
  IsString,
  IsUUID,
  isUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ValidateIf,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from "class-validator";

const scheduleRoles = ["BARTENDER", "SENIOR_BARTENDER", "BARBACK", "TRAINEE", "BAR_MANAGER"];
export const shiftTypes = ["MORNING", "DAY", "EVENING", "NIGHT"] as const;
const statuses = ["VACATION", "SICK_LEAVE", "NO_SHOW"];

@ValidatorConstraint({ name: "shiftSettingIdOrNull", async: false })
class ShiftSettingIdOrNull implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return value === null || (typeof value === "string" && isUUID(value));
  }
}

export class ScheduleMonthQueryDto {
  @ApiProperty({ minimum: 2000, maximum: 2200 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;
}

export class ScheduleRosterQueryDto {
  @ApiProperty({ format: "date" })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class ScheduleRosterShiftDto {
  @ApiProperty({ format: "uuid" })
  membershipId!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  roleLabel!: string;

  @ApiProperty({ enum: [...shiftTypes, "UNSCHEDULED"] })
  shiftCode!: (typeof shiftTypes)[number] | "UNSCHEDULED";

  @ApiProperty()
  startMinute!: number;

  @ApiProperty()
  durationHours!: number;

  @ApiProperty({ enum: ["UPCOMING", "MISSED", "ARRIVED", "LEFT"] })
  attendanceState!: "UPCOMING" | "MISSED" | "ARRIVED" | "LEFT";

  @ApiPropertyOptional({ default: false })
  unscheduled?: boolean;
}

export class AttendanceIntervalDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "date" })
  workDate!: string;

  @ApiProperty({ example: "08:00" })
  arrivalTime!: string;

  @ApiPropertyOptional({ example: "20:00", nullable: true })
  departureTime!: string | null;

  @ApiProperty({ format: "date-time" })
  startedAt!: string;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  endedAt!: string | null;
}

export class AttendanceStateDto {
  @ApiProperty({ format: "uuid" })
  membershipId!: string;

  @ApiProperty({ example: "Europe/Moscow" })
  timeZone!: string;

  @ApiPropertyOptional({ type: AttendanceIntervalDto, nullable: true })
  openInterval!: AttendanceIntervalDto | null;
}

export class AttendanceStartResponseDto {
  @ApiProperty()
  requiresConfirmation!: boolean;

  @ApiPropertyOptional()
  minutesSincePreviousEnd?: number;

  @ApiPropertyOptional({ format: "date-time" })
  previousEndedAt?: string;

  @ApiPropertyOptional({ type: AttendanceIntervalDto })
  interval?: AttendanceIntervalDto;
}

export class AttendanceStartDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  confirmSameDayRestart?: boolean;
}

export class AttendanceCorrectionDto {
  @ApiProperty({ example: "08:00" })
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/u)
  arrivalTime!: string;

  @ApiProperty({ example: "20:00", nullable: true })
  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/u)
  departureTime!: string | null;
}

export class ScheduleRosterDayDto {
  @ApiProperty({ format: "date" })
  date!: string;

  @ApiProperty({ type: [ScheduleRosterShiftDto] })
  shifts!: ScheduleRosterShiftDto[];
}

export class ScheduleRosterDto {
  @ApiProperty({ example: "Europe/Moscow" })
  timeZone!: string;

  @ApiProperty({ type: [ScheduleRosterDayDto] })
  days!: ScheduleRosterDayDto[];
}

export class ScheduleDateMarkerDto {
  @ApiProperty({ format: "date" })
  date!: string;

  @ApiProperty({ enum: ["INVENTORY"] })
  type!: "INVENTORY";
}

export class ScheduleValueDto {
  @ApiProperty({ enum: ["SHIFT", "STATUS", "EMPTY"] })
  @IsIn(["SHIFT", "STATUS", "EMPTY"])
  kind!: "SHIFT" | "STATUS" | "EMPTY";

  @ApiPropertyOptional({ minimum: 1, maximum: 24 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  durationHours?: number;

  @ApiPropertyOptional({ enum: shiftTypes })
  @IsOptional()
  @IsIn(shiftTypes)
  shiftCode?: (typeof shiftTypes)[number];

  @ApiPropertyOptional({ minimum: 0, maximum: 1439 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute?: number;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  @IsOptional()
  @IsUUID()
  shiftSettingId?: string | null;

  @ApiPropertyOptional({ enum: statuses })
  @IsOptional()
  @IsIn(statuses)
  status?: "VACATION" | "SICK_LEAVE" | "NO_SHOW";
}

export class ScheduleTaskTransferDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  taskId!: string;

  @ApiProperty({ format: "uuid", type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  memberId!: string | null;
}

export class ScheduleCellDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  membershipId!: string;

  @ApiProperty({ format: "date" })
  @IsDateString({ strict: true })
  date!: string;

  @ApiProperty({ type: ScheduleValueDto })
  @ValidateNested()
  @Type(() => ScheduleValueDto)
  value!: ScheduleValueDto;

  @ApiPropertyOptional({ type: [ScheduleTaskTransferDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScheduleTaskTransferDto)
  taskTransfers?: ScheduleTaskTransferDto[];
}

export class ScheduleCellsDto {
  @ApiProperty({ type: [ScheduleCellDto], minItems: 1, maxItems: 500 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ScheduleCellDto)
  cells!: ScheduleCellDto[];
}

export class ScheduleAssignmentDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  membershipId!: string;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  templateId!: string;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  templateVersionId!: string;

  @ApiProperty({ format: "date" })
  @IsDateString({ strict: true })
  cycleAnchorDate!: string;

  @ApiProperty({ format: "date" })
  @IsDateString({ strict: true })
  applyFromDate!: string;
}

export class ScheduleGenerateDto extends ScheduleMonthQueryDto {
  @ApiProperty({ type: [ScheduleAssignmentDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ScheduleAssignmentDto)
  assignments!: ScheduleAssignmentDto[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  overwrite?: boolean;
}

export class ScheduleExtendDto extends ScheduleMonthQueryDto {
  @ApiProperty({
    type: "array",
    items: { type: "string", format: "uuid" },
    minItems: 1,
    maxItems: 200,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  membershipIds!: string[];
}

export class ScheduleTemplateDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  name!: string;

  @ApiProperty({
    type: "array",
    items: { type: "string", format: "uuid", nullable: true },
    minItems: 1,
    maxItems: 31,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(31)
  @Validate(ShiftSettingIdOrNull, { each: true })
  days!: Array<string | null>;
}

export class ScheduleShiftSettingDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  id!: string;

  @ApiProperty({ enum: shiftTypes })
  @IsIn(shiftTypes)
  shiftCode!: (typeof shiftTypes)[number];

  @ApiProperty({ minimum: 0, maximum: 1439 })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute!: number;

  @ApiProperty({ minimum: 1, maximum: 24 })
  @IsInt()
  @Min(1)
  @Max(24)
  defaultDurationHours!: number;
}

export class ScheduleShiftSettingInputDto {
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ enum: shiftTypes })
  @IsIn(shiftTypes)
  shiftCode!: (typeof shiftTypes)[number];

  @ApiProperty({ minimum: 0, maximum: 1439 })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute!: number;

  @ApiProperty({ minimum: 1, maximum: 24 })
  @IsInt()
  @Min(1)
  @Max(24)
  defaultDurationHours!: number;
}

export class ScheduleShiftSettingsDto {
  @ApiProperty({ type: [ScheduleShiftSettingInputDto], minItems: 0 })
  @IsArray()
  @ArrayUnique(
    (setting: ScheduleShiftSettingInputDto) =>
      setting.id ?? `${setting.shiftCode}:${setting.startMinute}:${setting.defaultDurationHours}`,
  )
  @ValidateNested({ each: true })
  @Type(() => ScheduleShiftSettingInputDto)
  settings!: ScheduleShiftSettingInputDto[];
}

export class ScheduleCommentDto {
  @ApiProperty({ maxLength: 250 })
  @IsString()
  @MaxLength(250)
  text!: string;
}

export class ScheduleExportQueryDto extends ScheduleMonthQueryDto {
  @ApiProperty({ enum: ["pdf", "xlsx"] })
  @IsIn(["pdf", "xlsx"])
  format!: "pdf" | "xlsx";
}

export class ScheduleRoleDto {
  @ApiProperty({ enum: scheduleRoles })
  @IsIn(scheduleRoles)
  role!: string;
}
