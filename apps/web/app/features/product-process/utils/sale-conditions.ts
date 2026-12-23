import type { SaleConditions } from "../types";

export function saleConditionsText(conditions?: SaleConditions): string {
  if (!conditions) return "Не указаны.";
  if (conditions.type === "manual") return conditions.text ?? "";
  if (conditions.type === "immediate") return "Использовать сразу после приготовления";
  return `Хранить в закрытой пищевой ёмкости при ${conditions.temperature || "_"} °C не более ${conditions.hours || "___"} часов с момента приготовления`;
}
