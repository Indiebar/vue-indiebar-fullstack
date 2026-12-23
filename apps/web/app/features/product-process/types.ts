export type FlowSource = { kind: "ingredient" | "output"; id: string };

export type FlowRow = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  source?: FlowSource;
  needsReview?: boolean;
};

export type ProcessOperation = {
  name: string;
  description: string;
  inputs: FlowRow[];
  outputs: FlowRow[];
  waste: FlowRow[];
};

export type ProcessIngredient = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  netAmount: string;
  netUnit: string;
  netNeedsReview?: boolean;
};

export type SaleConditions = {
  type: "manual" | "immediate" | "storage";
  text?: string;
  temperature?: string;
  hours?: string;
};

export type ClassicDetails = {
  number?: string;
  source?: string;
  outputMassGrams?: string;
  protein?: string;
  fat?: string;
  carbohydrates?: string;
  calories?: string;
  ingredients?: Array<{
    id: string;
    grossGrams?: string;
    netGrams?: string;
  }>;
};

export type ProcessDraft = {
  reviewOrigin?: "station" | "process" | "both";
  stationAcknowledgement?: string;
  classicDetails?: ClassicDetails;
  saleConditions?: SaleConditions;
  ingredients?: ProcessIngredient[];
  operations: ProcessOperation[];
  output: { amount: string; unit: string } | null;
  finalOutputId?: string | null;
};

export type ProcessCard = {
  productId: string;
  draft: ProcessDraft;
  stale: boolean;
};

export function emptyOperation(): ProcessOperation {
  return { name: "", description: "", inputs: [], outputs: [], waste: [] };
}
