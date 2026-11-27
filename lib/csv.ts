/**
 * Minimal CSV parser that supports quoted fields, escaped quotes, CRLF,
 * and a UTF-8 BOM. No external dependency.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function normalizeCsvHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[#]/g, " number ")
    .replace(/[_\-\/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findHeaderIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeCsvHeader);
  for (const alias of aliases) {
    const index = normalized.indexOf(normalizeCsvHeader(alias));
    if (index !== -1) return index;
  }
  return -1;
}
