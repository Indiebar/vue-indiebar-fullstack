import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class SaveVenueAnnouncementDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @MaxLength(100)
  title!: string;

  @ApiProperty({ minLength: 1, maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  body!: string;

  @ApiPropertyOptional({ type: String, format: "date", nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  eventDate?: string | null;

  @ApiPropertyOptional({ type: String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", nullable: true })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  eventTime?: string | null;

  @ApiPropertyOptional({ type: String, format: "uri", maxLength: 2048, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  externalUrl?: string | null;
}

export class VenueAnnouncementDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ maxLength: 100 })
  title!: string;

  @ApiProperty({ maxLength: 1000 })
  body!: string;

  @ApiProperty({ type: String, format: "date", nullable: true })
  eventDate!: string | null;

  @ApiProperty({ type: String, pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", nullable: true })
  eventTime!: string | null;

  @ApiProperty({ type: String, format: "uri", nullable: true })
  externalUrl!: string | null;

  @ApiProperty()
  isAcknowledged!: boolean;

  @ApiProperty()
  isAuthor!: boolean;

  @ApiProperty({ type: Number, nullable: true })
  acknowledgementCount!: number | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: Date;

  @ApiProperty({ format: "date-time" })
  updatedAt!: Date;
}

export class VenueAnnouncementAcknowledgementDto {
  @ApiProperty()
  fullName!: string;
}

export class VenueAnnouncementAcknowledgementResultDto {
  @ApiProperty()
  isAcknowledged!: boolean;
}
