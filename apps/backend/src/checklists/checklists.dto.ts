import { ApiProperty } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

export class VenueChecklistStepDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  id!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  text!: string;
}

export class SaveVenueChecklistDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MaxLength(100)
  title!: string;

  @ApiProperty({ type: [VenueChecklistStepDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => VenueChecklistStepDto)
  steps!: VenueChecklistStepDto[];
}

export class VenueChecklistStepChangeDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  stepId!: string;

  @ApiProperty()
  @IsBoolean()
  completed!: boolean;
}

export class UpdateVenueChecklistProgressDto {
  @ApiProperty({ type: [VenueChecklistStepChangeDto], minItems: 1, maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => VenueChecklistStepChangeDto)
  changes!: VenueChecklistStepChangeDto[];
}

export class ReorderVenueChecklistsDto {
  @ApiProperty({
    type: "array",
    items: { type: "string", format: "uuid" },
    minItems: 1,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID("all", { each: true })
  checklistIds!: string[];
}

export class VenueChecklistProgressDto {
  @ApiProperty({ type: [String], format: "uuid" })
  completedStepIds!: string[];
}

export class VenueChecklistDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ maxLength: 100 })
  title!: string;

  @ApiProperty()
  position!: number;

  @ApiProperty({ type: [VenueChecklistStepDto], maxItems: 50 })
  steps!: VenueChecklistStepDto[];

  @ApiProperty({ format: "date-time" })
  createdAt!: Date;

  @ApiProperty({ format: "date-time" })
  updatedAt!: Date;
}
