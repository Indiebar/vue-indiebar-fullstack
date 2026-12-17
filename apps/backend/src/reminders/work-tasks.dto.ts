import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class WorkTaskInputDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  description!: string;
  @ApiProperty({ enum: ["ALL", "DATE", "SHIFT", "MEMBERS"] })
  @IsIn(["ALL", "DATE", "SHIFT", "MEMBERS"])
  assignment!: "ALL" | "DATE" | "SHIFT" | "MEMBERS";
  @ApiPropertyOptional({ enum: ["MORNING", "DAY", "EVENING", "NIGHT"] })
  @IsOptional()
  @IsIn(["MORNING", "DAY", "EVENING", "NIGHT"])
  shiftCode?: "MORNING" | "DAY" | "EVENING" | "NIGHT";
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  memberIds?: string[];
  @ApiProperty({ enum: ["EACH", "ONE"] })
  @IsIn(["EACH", "ONE"])
  mode!: "EACH" | "ONE";
  @ApiProperty({ example: "2026-12-16" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dueDate!: string;
  @ApiPropertyOptional({ minimum: 0, maximum: 1439 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  dueMinute?: number;
  @ApiPropertyOptional({ maxLength: 500, description: "Причина изменения срока задачи" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  rescheduleReason?: string;
}

export class WorkTaskAvailabilityQueryDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  memberId!: string;

  @ApiProperty({ format: "date" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class WorkTaskAvailabilityDto {
  @ApiProperty()
  working!: boolean;
}

export class WorkTaskActionDto {
  @ApiProperty({
    enum: [
      "seen",
      "complete",
      "undo",
      "return",
      "obstacle",
      "not_completed",
      "close",
      "delete",
      "transfer",
    ],
  })
  @IsIn([
    "seen",
    "complete",
    "undo",
    "return",
    "obstacle",
    "not_completed",
    "close",
    "delete",
    "transfer",
  ])
  action!: string;
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  memberId?: string;
}

export class VenueTimeZoneDto {
  @ApiProperty() @IsString() timeZone!: string;
}

export class WorkTaskMemberDto {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty({ type: Object }) user!: { profile: { fullName: string } | null };
}
export class WorkTaskRecipientDto {
  @ApiProperty() memberId!: string;
  @ApiProperty({ type: String, nullable: true }) completedAt!: Date | null;
}
export class WorkTaskEventDto {
  @ApiProperty() actorName!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ type: Object }) data!: object;
  @ApiProperty() createdAt!: Date;
}
export class WorkTaskDto {
  @ApiProperty({ enum: ["GREEN", "YELLOW", "RED"] }) deadlineState!: string;
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() description!: string;
  @ApiProperty() assignment!: string;
  @ApiProperty({ nullable: true, type: String }) shiftCode!: string | null;
  @ApiProperty() mode!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: "date" }) dueDate!: Date;
  @ApiProperty({ nullable: true, type: Number }) dueMinute!: number | null;
  @ApiProperty() timeZone!: string;
  @ApiProperty() changed!: boolean;
  @ApiProperty({ type: [WorkTaskMemberDto] }) members!: WorkTaskMemberDto[];
  @ApiProperty({ type: [WorkTaskRecipientDto] }) recipients!: WorkTaskRecipientDto[];
  @ApiProperty({ type: [WorkTaskEventDto] }) events!: WorkTaskEventDto[];
}
