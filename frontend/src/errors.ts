/** The message of an unknown thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Remove the `Request failed: 409 Conflict (/api/decks): ` prefix that `HttpStore` adds,
 * leaving the server's explanation.
 */
export function plainErrorMessage(error: unknown): string {
  const message = errorMessage(error)
  const detail = /\)\s*:\s*(.+)$/s.exec(message)
  return detail ? detail[1] : message
}
