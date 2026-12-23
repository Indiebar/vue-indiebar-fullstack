export type ProductComponentInput = {
  productId: string;
  unitId: string;
  amount: number;
};

export type ProductProcessFlowRow = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  source?: { kind: "ingredient" | "output"; id: string };
  needsReview?: boolean;
};

export type ProductProcessIngredient = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  netAmount: string;
  netUnit: string;
  netNeedsReview?: boolean;
};

export type ProductSaleConditions = {
  type: "manual" | "immediate" | "storage";
  text?: string;
  temperature?: string;
  hours?: string;
};

export type ProductClassicDetails = {
  number?: string;
  source?: string;
  outputMassGrams?: string;
  protein?: string;
  fat?: string;
  carbohydrates?: string;
  calories?: string;
  ingredients?: Array<{ id: string; grossGrams?: string; netGrams?: string }>;
};

export type ProductProcessDraft = {
  reviewOrigin?: "station" | "process" | "both";
  stationAcknowledgement?: string;
  classicDetails?: ProductClassicDetails;
  saleConditions?: ProductSaleConditions;
  ingredients?: ProductProcessIngredient[];
  operations: Array<{
    name: string;
    description: string;
    inputs: ProductProcessFlowRow[];
    outputs: ProductProcessFlowRow[];
    waste: ProductProcessFlowRow[];
  }>;
  output: { amount: string; unit: string } | null;
  finalOutputId?: string | null;
};

export type ProductBaseInput = {
  processCard?: ProductProcessDraft;
  workflowStatus?: "ACTIVE" | "IN_DEVELOPMENT";
  name: string;
  technology: string;
  comment?: string;
  output?: { amount: number; unitId: string };
  components: ProductComponentInput[];
};

export type LocalIngredientInput = {
  name: string;
  categoryCode: string;
  brand?: string;
  strength?: number;
  country?: string;
  externalIdentifier?: string;
};

export type PreparationInput = ProductBaseInput & { categoryCode: string };

export type CocktailInput = ProductBaseInput & {
  glassId: string;
  iceId: string;
  preparationMethodId: string;
  garnishSelections?: Array<{
    id: string;
    amount: number;
    unitId: string;
  }>;
  categoryIds?: string[];
};

export type CreateProductContext = {
  companyId: string;
  venueId: string;
} & (
  | {
      userId: string;
      internalUserId?: never;
      internalSessionId?: never;
      grantId?: never;
      serviceSessionId?: never;
    }
  | {
      userId: null;
      internalUserId: string;
      internalSessionId: string;
      grantId: string;
      serviceSessionId: string;
    }
);
