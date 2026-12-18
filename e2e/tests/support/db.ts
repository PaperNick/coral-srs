import { DatabaseSync } from 'node:sqlite'

function testDatabasePath(): string {
  const file = process.env.CORAL_E2E_DB
  if (!file) {
    throw new Error('CORAL_E2E_DB is not set; the Playwright config sets it.')
  }
  return file
}

/**
 * Put one deck back as the server first saw it: every word new, with no memories and no review
 * log. Other decks are untouched.
 */
export function resetDeck(dataset: string): void {
  const db = new DatabaseSync(testDatabasePath())
  try {
    db.exec('PRAGMA busy_timeout = 5000')
    db.exec('BEGIN')
    const run = (sql: string) => db.prepare(sql).run(dataset)
    run(`UPDATE items SET srs_state = 'new' WHERE dataset = ?`)
    run('DELETE FROM reviews WHERE dataset = ?')
    run('DELETE FROM facets WHERE dataset = ?')
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}
