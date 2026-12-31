/**
 * Unique synthetic test data helpers.
 * Use these so every scenario creates its own records and runs reliably in any order.
 */
export function uniqueSuffix(prefix = "qa") {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function uniqueUsername(prefix = "client") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function uniquePlantName(prefix = "Fern") {
  return `${prefix} ${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 5)}`;
}

export function uniqueCategoryName(prefix = "Cat") {
  return `${prefix} ${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 5)}`;
}
