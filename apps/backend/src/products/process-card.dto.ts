import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsArray, IsIn, IsOptional, IsString, ValidateNested } from "class-validator";

export class ProcessFlowSourceDto {
  @ApiProperty({ enum: ["ingredient", "output"] })
  @IsIn(["ingredient", "output"])
  kind!: "ingredient" | "output";

  @ApiProperty()
  @IsString()
  id!: string;
}

export class ProcessFlowRowDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() needsReview?: boolean;
  @ApiProperty() @IsString() id!: string;
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() amount!: string;
  @ApiProperty() @IsString() unit!: string;
  @ApiPropertyOptional({ type: ProcessFlowSourceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProcessFlowSourceDto)
  source?: ProcessFlowSourceDto;
}

export class ProcessOperationDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() description!: string;
  @ApiProperty({ type: [ProcessFlowRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessFlowRowDto)
  inputs!: ProcessFlowRowDto[];
  @ApiProperty({ type: [ProcessFlowRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessFlowRowDto)
  outputs!: ProcessFlowRowDto[];
  @ApiProperty({ type: [ProcessFlowRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessFlowRowDto)
  waste!: ProcessFlowRowDto[];
}

export class ProcessOutputDto {
  @ApiProperty() @IsString() amount!: string;
  @ApiProperty() @IsString() unit!: string;
}

export class ProcessIngredientDto {
  @ApiProperty() @IsString() id!: string;
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() @IsString() amount!: string;
  @ApiProperty() @IsString() unit!: string;
  @ApiProperty() @IsString() netAmount!: string;
  @ApiProperty() @IsString() netUnit!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() netNeedsReview?: boolean;
}

export class SaleConditionsDto {
  @ApiProperty({ enum: ["manual", "immediate", "storage"] })
  @IsIn(["manual", "immediate", "storage"])
  type!: "manual" | "immediate" | "storage";

  @ApiPropertyOptional() @IsOptional() @IsString() text?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() temperature?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() hours?: string;
}

export class ClassicIngredientMassDto {
  @ApiProperty() @IsString() id!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() grossGrams?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() netGrams?: string;
}

export class ClassicDetailsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() number?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() source?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() outputMassGrams?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() protein?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fat?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() carbohydrates?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() calories?: string;
  @ApiPropertyOptional({ type: [ClassicIngredientMassDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClassicIngredientMassDto)
  ingredients?: ClassicIngredientMassDto[];
}

export class ProcessCardDraftDto {
  @ApiPropertyOptional({ enum: ["station", "process", "both"] })
  @IsOptional()
  @IsIn(["station", "process", "both"])
  reviewOrigin?: "station" | "process" | "both";
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stationAcknowledgement?: string;

  @ApiPropertyOptional({ type: ClassicDetailsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ClassicDetailsDto)
  classicDetails?: ClassicDetailsDto;

  @ApiPropertyOptional({ type: SaleConditionsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SaleConditionsDto)
  saleConditions?: SaleConditionsDto;

  @ApiPropertyOptional({ type: [ProcessIngredientDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessIngredientDto)
  ingredients?: ProcessIngredientDto[];

  @ApiProperty({ type: [ProcessOperationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessOperationDto)
  operations!: ProcessOperationDto[];

  @ApiProperty({ type: ProcessOutputDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProcessOutputDto)
  output!: ProcessOutputDto | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  finalOutputId?: string | null;
}
