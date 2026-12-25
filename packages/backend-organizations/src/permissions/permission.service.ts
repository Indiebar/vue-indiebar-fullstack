import { Injectable } from "@nestjs/common";

export const permissionCatalog = {
  view_archive: "Просмотр архива",
  manage_products: "Создание и редактирование продукции",
  manage_product_archive: "Архивирование и восстановление",
  delete_products_permanently: "Удаление продукции",
  export_data: "Выгрузка",
  invite_employees: "Приглашение сотрудников",
  invite_bar_manager: "Приглашение сотрудников нового заведения",
  invite_chef_bartender: "Приглашение шеф-бармена",
  manage_team: "Управление командой",
  manage_delegated_permissions: "Управление правами",
  create_venues: "Создание заведений",
  manage_announcements: "Управление объявлениями",
  manage_checklists: "Управление чек-листами",
  manage_venues: "Управление заведениями компании",
  manage_company: "Управление компанией",
  view_history: "Просмотр истории",
  manage_schedule: "Управление графиком",
  manage_work_tasks: "Создание задач",
} as const;

export type PermissionCode = keyof typeof permissionCatalog;
export type WorkspaceRole = "bartender" | "senior_bartender" | "bar_manager" | "chef_bartender";

export const VENUE_PERMISSION_CODES = [
  "view_archive",
  "manage_products",
  "manage_product_archive",
  "delete_products_permanently",
  "export_data",
  "invite_employees",
  "invite_bar_manager",
  "manage_team",
  "manage_delegated_permissions",
  "manage_announcements",
  "manage_checklists",
  "manage_schedule",
  "manage_work_tasks",
] as const satisfies readonly PermissionCode[];

export const DELEGATABLE_PERMISSION_CODES = [
  "manage_products",
  "manage_product_archive",
  "delete_products_permanently",
  "export_data",
  "invite_employees",
  "manage_announcements",
  "manage_checklists",
  "manage_schedule",
  "manage_work_tasks",
] as const satisfies readonly PermissionCode[];

const DEFAULT_VENUE_PERMISSIONS: PermissionCode[] = ["view_archive"];
export const FULL_VENUE_MANAGEMENT_PERMISSIONS: PermissionCode[] = [
  ...DEFAULT_VENUE_PERMISSIONS,
  "manage_products",
  "manage_product_archive",
  "delete_products_permanently",
  "export_data",
  "invite_employees",
  "invite_bar_manager",
  "manage_team",
  "manage_delegated_permissions",
  "create_venues",
  "manage_announcements",
  "manage_checklists",
  "manage_schedule",
  "manage_work_tasks",
];
export const BAR_MANAGER_PERMISSIONS: PermissionCode[] = [
  ...FULL_VENUE_MANAGEMENT_PERMISSIONS,
  "view_history",
  "invite_chef_bartender",
];
const CHEF_BARTENDER_PERMISSIONS: PermissionCode[] = [
  "invite_chef_bartender",
  "manage_venues",
  "manage_company",
  "view_history",
];

export type PermissionEvaluationInput = {
  role: WorkspaceRole;
  permissionOverrides?: Array<{ code: string; enabled: boolean }>;
  fullVenueManagement?: boolean;
  hasBarManager?: boolean;
  hasChefBartender?: boolean;
};

@Injectable()
export class PermissionService {
  evaluate(input: PermissionEvaluationInput): PermissionCode[] {
    const permissions = new Set<PermissionCode>(DEFAULT_VENUE_PERMISSIONS);

    if (input.role === "bar_manager") {
      BAR_MANAGER_PERMISSIONS.forEach((permission) => permissions.add(permission));
      return permissionsArray(permissions);
    }

    if (input.role === "chef_bartender") {
      CHEF_BARTENDER_PERMISSIONS.forEach((permission) => permissions.add(permission));
      FULL_VENUE_MANAGEMENT_PERMISSIONS.forEach((permission) => permissions.add(permission));
      return permissionsArray(permissions);
    }

    if (input.fullVenueManagement) {
      FULL_VENUE_MANAGEMENT_PERMISSIONS.forEach((permission) => permissions.add(permission));
      return permissionsArray(permissions);
    }

    return applyOverrides(permissions, input.permissionOverrides);
  }
}

function permissionsArray(permissions: Set<PermissionCode>): PermissionCode[] {
  return [...permissions];
}

function applyOverrides(
  defaults: Set<PermissionCode>,
  overrides: PermissionEvaluationInput["permissionOverrides"],
): PermissionCode[] {
  for (const override of overrides ?? []) {
    if (!isPermissionCode(override.code)) continue;
    if (!isVenuePermission(override.code)) continue;
    if (override.enabled) defaults.add(override.code);
    else defaults.delete(override.code);
  }
  return [...defaults];
}

function isPermissionCode(value: string): value is PermissionCode {
  return Object.hasOwn(permissionCatalog, value);
}

export function isVenuePermission(permission: PermissionCode): boolean {
  return VENUE_PERMISSION_CODES.includes(permission as (typeof VENUE_PERMISSION_CODES)[number]);
}
