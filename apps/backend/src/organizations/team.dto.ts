import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  IsUUID,
  ValidateNested,
} from "class-validator";
import {
  permissionCatalog,
  venueRoles,
  type PermissionCode,
} from "@indiebar/backend-organizations";

const permissionCodes = Object.keys(permissionCatalog);

export class UpdateTeamMemberDto {
  @ApiProperty({ enum: venueRoles })
  @IsIn([...venueRoles])
  role!: (typeof venueRoles)[number];

  @ApiProperty({ enum: permissionCodes, isArray: true })
  @IsArray()
  @ArrayMaxSize(permissionCodes.length)
  @ArrayUnique()
  @IsIn(permissionCodes, { each: true })
  permissions!: PermissionCode[];

  @ApiPropertyOptional({ type: [String], format: "uuid" })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID("4", { each: true })
  responsibilityAreaIds?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  hasFullManagementPackage?: boolean;
}

export class CreateVenueResponsibilityAreaDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}

export class VenueResponsibilityAreaUpdateResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  isBuiltIn!: boolean;
}

export class VenueResponsibilityAreaDeleteResponseDto {
  @ApiProperty({ enum: [true] })
  accepted!: true;
}

export class TeamMemberUpdateResponseDto {
  @ApiProperty({ enum: [true] })
  accepted!: true;
}

export class TeamTaskTransferDto {
  @ApiProperty({ format: "uuid" }) @IsUUID() taskId!: string;
  @ApiProperty({ type: String, format: "uuid", nullable: true }) @IsOptional() @IsUUID() memberId!:
    string | null;
}

export class EndTeamMemberDto {
  @ApiProperty({ format: "date", example: "2026-10-19", description: "Первый нерабочий день" })
  @IsDateString({ strict: true })
  terminationDate!: string;

  @ApiPropertyOptional({ type: [TeamTaskTransferDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TeamTaskTransferDto)
  taskTransfers?: TeamTaskTransferDto[];
}
