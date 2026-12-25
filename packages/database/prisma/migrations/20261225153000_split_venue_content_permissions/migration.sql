CREATE TEMP TABLE "legacy_manage_venue_overrides" AS
SELECT "id", "venueMembershipId", "enabled", "changedByUserId", "changedAt"
FROM "venue_permission_overrides"
WHERE "code"::text = 'MANAGE_VENUE';

CREATE TYPE "PermissionCode_new" AS ENUM (
  'VIEW_ARCHIVE',
  'MANAGE_PRODUCTS',
  'MANAGE_PRODUCT_ARCHIVE',
  'DELETE_PRODUCTS_PERMANENTLY',
  'EXPORT_DATA',
  'INVITE_EMPLOYEES',
  'INVITE_BAR_MANAGER',
  'INVITE_CHEF_BARTENDER',
  'MANAGE_TEAM',
  'MANAGE_DELEGATED_PERMISSIONS',
  'CREATE_VENUES',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_CHECKLISTS',
  'MANAGE_VENUES',
  'MANAGE_COMPANY',
  'VIEW_HISTORY',
  'MANAGE_SCHEDULE',
  'MANAGE_WORK_TASKS'
);

ALTER TABLE "venue_permission_overrides"
ADD COLUMN "code_new" "PermissionCode_new";

UPDATE "venue_permission_overrides"
SET "code_new" = CASE
  WHEN "code"::text = 'MANAGE_VENUE' THEN 'MANAGE_ANNOUNCEMENTS'::"PermissionCode_new"
  ELSE "code"::text::"PermissionCode_new"
END;

ALTER TABLE "venue_permission_overrides"
DROP COLUMN "code";

ALTER TABLE "venue_permission_overrides"
RENAME COLUMN "code_new" TO "code";

ALTER TABLE "venue_permission_overrides"
ALTER COLUMN "code" SET NOT NULL;

CREATE UNIQUE INDEX "venue_permission_overrides_membership_code_key"
ON "venue_permission_overrides"("venueMembershipId", "code");

DROP TYPE "PermissionCode";
ALTER TYPE "PermissionCode_new" RENAME TO "PermissionCode";

INSERT INTO "venue_permission_overrides" (
  "venueMembershipId",
  "code",
  "enabled",
  "changedByUserId",
  "changedAt"
)
SELECT
  "venueMembershipId",
  'MANAGE_CHECKLISTS'::"PermissionCode",
  "enabled",
  "changedByUserId",
  "changedAt"
FROM "legacy_manage_venue_overrides";

DROP TABLE "legacy_manage_venue_overrides";
