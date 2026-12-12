/**
 * Pure TypeScript 6-digit Escrow Handoff PIN & deterministic SVG QR matrix utilities.
 * Zero external runtime dependencies to keep mobile/3G bundle budgets lean.
 */

export function generateSixDigitPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function formatHandoffPin(pin: string | undefined | null): string {
  const digits = String(pin || "").replace(/\D/g, "");
  if (digits.length === 6) {
    return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  }
  return String(pin || "");
}

export function buildEscrowHandoffPayload(orderId: string, pin: string): string {
  return `RABBIT-HANDOFF:${orderId}:${pin}`;
}

/**
 * Normalizes either a typed 6-digit PIN (`482 913`, `482-913`, `482913`) or a
 * scanned QR token (`RABBIT-HANDOFF:ORD-100242:482913`) into a 6-digit PIN candidate.
 */
export function parseEscrowHandoffInput(
  rawInput: string | undefined | null,
  expectedOrderId?: string,
): string {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return "";

  if (trimmed.toUpperCase().startsWith("RABBIT-HANDOFF:")) {
    const parts = trimmed.split(":");
    if (parts.length === 3) {
      const [, tokenOrderId, tokenPin] = parts;
      if (
        expectedOrderId &&
        tokenOrderId.trim().toLowerCase() !== expectedOrderId.trim().toLowerCase()
      ) {
        return "";
      }
      return tokenPin.replace(/\D/g, "");
    }
    return "";
  }

  return trimmed.replace(/[\s-]+/g, "");
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function paintFinderPattern(
  matrix: boolean[][],
  startRow: number,
  startCol: number,
): void {
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      matrix[startRow + r][startCol + c] = onBorder || inCenter;
    }
  }
}

function isFinderZone(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 8 && col < 8;
  const inTopRight = row < 8 && col >= size - 8;
  const inBottomLeft = row >= size - 8 && col < 8;
  return inTopLeft || inTopRight || inBottomLeft;
}

/**
 * Produces a deterministic 21x21 QR-style boolean matrix with canonical finder
 * squares, timing stripes, and payload-derived data bits.
 */
export function generateQrMatrix(payload: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  paintFinderPattern(matrix, 0, 0);
  paintFinderPattern(matrix, 0, size - 7);
  paintFinderPattern(matrix, size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  let state = hashSeed(payload || "RABBIT-ESCROW") || 1;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinderZone(r, c, size) || r === 6 || c === 6) continue;
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      matrix[r][c] = (state & 1) === 1;
    }
  }

  return matrix;
}
