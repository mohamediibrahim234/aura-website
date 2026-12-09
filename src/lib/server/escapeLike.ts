/** Escapes LIKE/ILIKE wildcards so user input is matched literally (case-insensitive). */
export function escapeLike(input: string) {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}
