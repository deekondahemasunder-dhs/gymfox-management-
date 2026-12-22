/**
 * Sanitize a cell value for CSV export to prevent CSV/spreadsheet formula injection.
 * Any value starting with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

/** Build a full RFC-4180 CSV string from headers and row arrays. */
export function buildSafeCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const rowLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(","),
  );
  return [headerLine, ...rowLines].join("\r\n");
}
