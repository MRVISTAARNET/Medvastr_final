import type { ApiProduct } from "@/lib/data";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isApiProduct(value: unknown): value is ApiProduct {
  return isRecord(value) && typeof value.id === "number";
}

export function getMetaCatalogProducts(payload: unknown): ApiProduct[] {
  if (!isRecord(payload)) return [];

  const data = payload.data;
  const pagedContent = isRecord(data) ? data.content : undefined;
  const candidates = Array.isArray(pagedContent)
    ? pagedContent
    : Array.isArray(data)
      ? data
      : payload.content;

  return Array.isArray(candidates) ? candidates.filter(isApiProduct) : [];
}
