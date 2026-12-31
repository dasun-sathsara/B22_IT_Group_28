/**
 * Unique synthetic test data helpers.
 * Respects QA Training App SRS v2.2 length limits:
 * - Category name: 3 to 10 characters
 * - Plant name: 3 to 25 characters
 * - Username: 4 to 20 characters (letters, numbers, underscores)
 */
function rand(len) {
  let out = "";
  while (out.length < len) {
    out += Math.random().toString(36).slice(2);
  }
  return out.slice(0, len);
}

export function uniqueSuffix(prefix = "qa") {
  return `${prefix}_${rand(6)}`;
}

export function uniqueUsername(prefix = "cli") {
  const clean = prefix.replace(/[^A-Za-z0-9_]/g, "").slice(0, 6) || "cli";
  return `${clean}_${rand(8)}`;
}

export function uniquePlantName(prefix = "Fern") {
  const clean = prefix.trim().slice(0, 14) || "Fern";
  return `${clean} ${rand(5)}`;
}

export function uniqueCategoryName(prefix = "Cat") {
  const clean = prefix.replace(/[^A-Za-z0-9]/g, "").slice(0, 3) || "Cat";
  return `${clean}${rand(6)}`;
}
