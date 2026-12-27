import type {
  CardPreview,
  DatasetConfig,
  DatasetItem,
  DatasetSummary,
  DatasetsResponse,
  DeckUpdateSummary,
  InstallDeckRequest,
  InstalledDeck,
  RateRequest,
  RateResponse,
  RatingIntervals,
  ReefWord,
  ReviewCard,
  SrsSettings,
  UpdateDeckRequest,
  UpdateDeckResponse,
} from '../types'
import type { DatasetSource } from '../datasets/types'
import type {
  DatasetStatistics,
  ItemUpdate,
  ListOptions,
  NewItem,
  StoredFacet,
  StoredItem,
  Storage,
} from '../storage/types'
import { createScheduler, FSRS_VERSION, Rating } from '../fsrs7'
import type { Scheduler } from '../fsrs7'
import { ALL_DUE_LIMIT, normalizeLimit } from '../storage/limits'
import { DECK_SCHEMA_VERSION, normalizeDataset, normalizeRegistry } from '../domain/datasets'
import {
  askableKinds,
  describeChanges,
  describeItems,
  normalizeDeckUrl,
  planDeckUpdate,
  readItems,
} from '../domain/decks'
import { toCard } from '../domain/cards'
import { ConflictError, NotFoundError } from '../domain/errors'
import {
  dueQueue,
  facetAfter,
  facetCard,
  facetInterval,
  facetKinds,
  groupByItem,
  isRecalled,
  isReefWord,
  memoryInfo,
  newFacet,
  summarizeMemory,
} from '../domain/memory'
import { isDesiredRetention, resolveSrsSettings } from '../domain/srs'

export interface AddVocabOptions {
  characters: string
  meanings?: string[]
  readings?: string[]
  level?: number
  audio?: string | null
  dataset?: string | null
}

interface Registry {
  datasets: DatasetConfig[]
  byId: Map<string, DatasetConfig>
  warnings: string[]
}

/**
 * `limit` is the most memories to ask (none takes every due memory); `retention` is the learner's
 * own target for the deck, which wins over the deck file.
 */
export interface ReviewStartOptions {
  limit?: number
  retention?: number
}

/** The wait in milliseconds that each rating would schedule, for the labels under the buttons. */
function ratingIntervals(outcomes: ReturnType<Scheduler['preview']>): RatingIntervals {
  return {
    [Rating.NotYet]: outcomes[Rating.NotYet].intervalMs,
    [Rating.Hard]: outcomes[Rating.Hard].intervalMs,
    [Rating.GotIt]: outcomes[Rating.GotIt].intervalMs,
    [Rating.Easy]: outcomes[Rating.Easy].intervalMs,
  }
}

function installedSource(value: unknown): InstalledDeck['source'] {
  if (value === undefined) {
    return 'custom'
  }
  if (value === 'community' || value === 'custom') {
    return value
  }
  throw new Error("source must be 'community' or 'custom'.")
}

function declaredIdOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/**
 * Application service for lessons, reviews, practice, and dashboard stats.
 *
 * It depends only on the storage and dataset-source ports, so it is independent
 * of the concrete implementations. Every smart-review deck is scheduled by FSRS-7, one
 * memory per thing the deck asks about a word.
 */
export class SrsService {
  constructor(
    private readonly storage: Storage,
    private readonly source: DatasetSource,
    private readonly now: () => number = Date.now
  ) {}

  private registryCache: Promise<Registry> | null = null
  private readonly schedulers = new Map<string, Scheduler>()

  /** Open the storage and seed any registered dataset that has no items yet. */
  async init(seedDatasets = true): Promise<void> {
    await this.storage.init()
    if (seedDatasets) {
      await this.seed()
    }
  }

  async close(): Promise<void> {
    await this.storage.close()
  }

  /** Import built-in decks that have no stored items yet. */
  async seed(): Promise<number> {
    const now = this.now()
    let inserted = 0

    for (const dataset of (await this.registry()).datasets) {
      // Installed decks already have their items stored.
      if (dataset.source !== 'builtin') {
        continue
      }
      // Check for any existing item without scanning the whole dataset.
      const existing = await this.storage.listItems(dataset.id, { limit: 1 })
      if (existing.length > 0) {
        continue
      }

      const items = await this.source.items(dataset)
      inserted += await this.storage.insertItems(
        items.map(item => this.toNewItem(dataset, item, now))
      )
    }

    return inserted
  }

  async datasets(): Promise<DatasetSummary[]> {
    const registered = (await this.registry()).datasets
    if (registered.length === 0) {
      return []
    }

    const now = this.now()
    const stats = await this.storage.datasetStatistics()
    const byDataset = new Map(stats.map(entry => [entry.dataset, entry]))
    return Promise.all(
      registered.map(dataset => this.datasetSummary(dataset, byDataset.get(dataset.id), now))
    )
  }

  async stats(): Promise<DatasetsResponse> {
    const { warnings } = await this.registry()
    const datasets = await this.datasets()
    return warnings.length > 0 ? { datasets, warnings } : { datasets }
  }

  /** A deck's SRS settings, with the defaults filled in. */
  async settingsFor(datasetId: string | null): Promise<SrsSettings> {
    const dataset = datasetId === null ? undefined : (await this.registry()).byId.get(datasetId)
    return resolveSrsSettings(dataset?.srs)
  }

  /**
   * The memories due now, one per word, oldest due first. Each carries what every rating would
   * schedule, for the interval under the buttons.
   */
  async startReview(dataset: string, options: ReviewStartOptions = {}): Promise<ReviewCard[]> {
    const now = this.now()
    const settings = await this.settingsFor(dataset)
    const retention = isDesiredRetention(options.retention)
      ? options.retention
      : settings.desiredRetention
    const scheduler = this.schedulerFor(retention, settings.parameters)
    const limit = normalizeLimit(options.limit ?? ALL_DUE_LIMIT)

    const queue = dueQueue(await this.storage.listFacets(dataset, 'learning'), now).slice(0, limit)
    if (queue.length === 0) {
      return []
    }
    const items = new Map(
      (await this.storage.getItems(queue.map(facet => facet.item_id))).map(item => [item.id, item])
    )
    return queue.flatMap((facet): ReviewCard[] => {
      const item = items.get(facet.item_id)
      if (!item) {
        return []
      }
      const next = ratingIntervals(scheduler.preview(facetCard(facet), now))
      return [{ ...toCard(item), question_type: facet.kind, next }]
    })
  }

  /**
   * Rate one memory of a word: the scheduler gives it a new interval, the review is logged, and the
   * word becomes a reef word when every memory it has is now far enough ahead.
   */
  async rate(itemId: number, request: RateRequest): Promise<RateResponse> {
    const item = await this.storage.getItem(itemId)
    if (!item) {
      throw new NotFoundError('item not found')
    }
    if (item.srs_state !== 'learning') {
      throw new Error('Only a word that is being learned can be reviewed.')
    }
    const facets = await this.storage.getFacets(itemId)
    const facet = facets.find(candidate => candidate.kind === request.question_type)
    if (!facet) {
      throw new NotFoundError(`The word has no ${request.question_type} memory.`)
    }

    const now = this.now()
    const settings = await this.settingsFor(item.dataset)
    const retention = isDesiredRetention(request.retention)
      ? request.retention
      : settings.desiredRetention
    const scheduler = this.schedulerFor(retention, settings.parameters)
    const outcome = scheduler.review(facetCard(facet), request.rating, now)
    const rated = facetAfter(facet, outcome.card)
    const previous = facetInterval(facet) ?? 0
    await this.storage.saveFacets([rated])

    const reef = isReefWord(
      facets.map(candidate => (candidate === facet ? rated : candidate)),
      settings.reefAfter
    )
    const state = reef ? 'reef' : 'learning'
    if (state !== item.srs_state) {
      await this.storage.updateItem(itemId, { srs_state: state })
    }
    await this.storage.insertReview({
      item_id: itemId,
      dataset: item.dataset,
      question_type: request.question_type,
      input: String(request.input ?? ''),
      correct: isRecalled(request.rating),
      rating: request.rating,
      srs_state_after: state,
      answered_at: now,
      fsrs_version: FSRS_VERSION,
      elapsed_days: outcome.elapsedDays,
      interval_ms: outcome.intervalMs,
      retrievability: outcome.retrievability,
      stability_long_before: facet.stability_long,
      stability_short_before: facet.stability_short,
      difficulty_before: facet.difficulty,
      stability_long_after: rated.stability_long,
      stability_short_after: rated.stability_short,
      difficulty_after: rated.difficulty,
    })
    return {
      srs_state: state,
      reef,
      intervalMs: outcome.intervalMs,
      dueAt: outcome.card.dueAt,
      grew: isRecalled(request.rating) && outcome.intervalMs > previous,
      next: ratingIntervals(scheduler.preview(outcome.card, now)),
    }
  }

  /** The next not-yet-learned items for a lesson, as many as the deck's lesson size. */
  async lessonItems(dataset: string): Promise<StoredItem[]> {
    const { lessonSize } = await this.settingsFor(dataset)
    return this.storage.newItems(dataset, lessonSize)
  }

  /** Every item in a dataset, in insertion order, optionally paged. */
  async practiceItems(dataset: string, options?: ListOptions): Promise<StoredItem[]> {
    return this.storage.listItems(dataset, options)
  }

  async getItem(id: number): Promise<StoredItem | undefined> {
    return this.storage.getItem(id)
  }

  /**
   * Start learning new items: each gets its memories, due at once, so it shows up in the next review.
   * The ones in `knownIds`, which the person already knows, go straight to the reef instead; bringing
   * one back makes it due like any reef word.
   */
  async learnItems(
    ids: number[],
    dataset?: string,
    knownIds: number[] = [],
    now = this.now()
  ): Promise<number> {
    if (ids.length === 0 && knownIds.length === 0) {
      return 0
    }
    const registry = await this.registry()
    const facets: StoredFacet[] = []
    const updates: ItemUpdate[] = []
    const known = new Set(knownIds)
    const itemIds = [...new Set([...ids, ...knownIds])]

    for (const item of await this.storage.getItems(itemIds)) {
      if (item.srs_state !== 'new' || item.dataset === null) {
        continue
      }
      if (dataset !== undefined && item.dataset !== dataset) {
        continue
      }
      const ask = registry.byId.get(item.dataset)?.ask
      for (const kind of facetKinds(item, ask)) {
        facets.push(newFacet({ id: item.id, dataset: item.dataset }, kind, now))
      }
      updates.push({
        id: item.id,
        patch: { srs_state: known.has(item.id) ? 'reef' : 'learning' },
      })
    }

    if (updates.length === 0) {
      return 0
    }
    await this.storage.saveFacets(facets)
    await this.storage.updateItems(updates)
    return updates.length
  }

  /** The words that left the queue, with how each of their memories stands. */
  async reefWords(dataset: string): Promise<ReefWord[]> {
    const words = groupByItem(await this.storage.listFacets(dataset, 'reef'))
    const items = await this.storage.getItems([...words.keys()])
    return items.map(item => ({
      ...toCard(item),
      memories: (words.get(item.id) ?? []).map(memoryInfo),
    }))
  }

  /**
   * Bring a reef word back: it is a learning word again and every memory is due now. The memories
   * keep their stability, so the next answers adjust them instead of starting over.
   */
  async requeueWord(itemId: number): Promise<void> {
    const item = await this.storage.getItem(itemId)
    if (!item) {
      throw new NotFoundError('item not found')
    }
    if (item.srs_state !== 'reef') {
      throw new Error('Only a reef word can be brought back.')
    }
    const now = this.now()
    const facets = await this.storage.getFacets(itemId)
    await this.storage.saveFacets(facets.map(facet => ({ ...facet, due_at: now })))
    await this.storage.updateItem(itemId, { srs_state: 'learning' })
  }

  async addVocab({
    characters,
    meanings,
    readings,
    level = 1,
    audio = null,
    dataset = null,
  }: AddVocabOptions): Promise<number> {
    return this.storage.insertItem({
      dataset,
      type: 'vocabulary',
      level,
      characters,
      readings: readings || [],
      meanings: meanings || [],
      audio: audio || null,
      srs_state: 'new',
      created_at: this.now(),
    })
  }

  /** Replace every item (and its reviews) in a dataset. Used by bulk imports. */
  async replaceVocab(words: DatasetItem[], dataset: string): Promise<number> {
    const now = this.now()
    const items: NewItem[] = words.map(word => ({
      dataset,
      type: 'vocabulary',
      level: word.level || 1,
      characters: word.characters,
      readings: word.readings || [],
      meanings: word.meanings || [],
      audio: word.audio || null,
      srs_state: 'new',
      created_at: now,
    }))
    return this.storage.replaceDataset(dataset, items)
  }

  /** Bulk item update used by dataset sync scripts. */
  async updateItems(updates: ItemUpdate[]): Promise<void> {
    await this.storage.updateItems(updates)
  }

  private async datasetSummary(
    dataset: DatasetConfig,
    entry: DatasetStatistics | undefined,
    now: number
  ): Promise<DatasetSummary> {
    const total = entry?.total ?? 0
    if (dataset.mode !== 'srs') {
      return { ...dataset, total }
    }

    const newCount = entry?.newCount ?? 0
    const reef = entry?.reef ?? 0
    const { memory, due, dueTomorrow } = summarizeMemory(
      await this.storage.listFacets(dataset.id, 'learning'),
      now
    )
    return {
      ...dataset,
      total,
      new: newCount,
      reef,
      learning: total - newCount - reef,
      due,
      dueTomorrow,
      memory,
    }
  }

  private schedulerFor(retention: number, parameters: readonly number[]): Scheduler {
    const key = `${retention}:${parameters.join(',')}`
    let scheduler = this.schedulers.get(key)
    if (!scheduler) {
      scheduler = createScheduler({ desiredRetention: retention, parameters })
      this.schedulers.set(key, scheduler)
    }
    return scheduler
  }

  private toNewItem(dataset: DatasetConfig, item: DatasetItem, now: number): NewItem {
    return {
      dataset: dataset.id,
      type: item.type ?? 'vocabulary',
      level: item.level || 1,
      characters: item.characters,
      readings: item.readings || [],
      meanings: item.meanings || [],
      audio: item.audio || null,
      key: item.key ?? null,
      srs_state: 'new',
      created_at: now,
    }
  }

  /**
   * Add a deck from a link: its entry, items and where it came from go in together or not at all.
   * The id must be free and the link new; the caller suggests ids (`uniqueDeckId`), this only checks.
   */
  async installDeck(request: InstallDeckRequest): Promise<DatasetConfig> {
    const origin = normalizeDeckUrl(typeof request?.origin === 'string' ? request.origin : '')
    if (!origin) {
      throw new Error('The link must start with http:// or https://.')
    }
    const source = installedSource(request?.source)
    const { dataset, warnings } = normalizeDataset(request?.entry, 'deck')
    if (!dataset) {
      throw new Error(warnings.join(' '))
    }
    const { items, problem } = readItems(request?.items ?? [], path => path)
    if (problem) {
      throw new Error(problem)
    }

    const { datasets } = await this.registry()
    if (datasets.some(existing => existing.id === dataset.id)) {
      throw new ConflictError(`Another deck already uses the id '${dataset.id}'.`)
    }
    if (datasets.some(existing => existing.origin === origin)) {
      throw new ConflictError('You already added this deck.')
    }

    const now = this.now()
    const installed: InstalledDeck = {
      id: dataset.id,
      entry: dataset,
      origin,
      declaredId: declaredIdOf(request?.declaredId),
      source,
      installedAt: now,
    }
    await this.storage.installDeck(
      installed,
      items.map(item => this.toNewItem(dataset, item, now))
    )
    this.registryCache = null
    return { ...dataset, source, origin }
  }

  /**
   * Bring an added deck up to date with a newer copy of its file. Cards are matched by `key`:
   * cards that stay keep their progress and new ones start as new. Cards the file dropped are
   * kept unless `dropped: 'remove'` says otherwise, because removing deletes their progress and
   * review history. The person's choices for the deck are kept.
   */
  async updateDeck(id: string, request: UpdateDeckRequest): Promise<UpdateDeckResponse> {
    const installed = (await this.storage.listInstalledDecks()).find(deck => deck.id === id)
    if (!installed) {
      const known = (await this.registry()).byId.get(id)
      if (known) {
        throw new Error('Built-in decks are updated with the app.')
      }
      throw new NotFoundError(`Deck '${id}' not found`)
    }
    const { items, problem } = readItems(request?.items ?? [], path => path)
    if (problem) {
      throw new Error(problem)
    }
    const possible = askableKinds(describeItems(items))
    const lost = (installed.entry.ask ?? []).filter(kind => !possible.includes(kind))
    if (lost.length > 0) {
      throw new Error(
        `Every card in the new version needs a ${lost.join(' and a ')} to keep asking for it.`
      )
    }

    const fromVersion = installed.entry.version ?? 1
    const declared = Number.isInteger(request.version) && (request.version ?? 0) > 0
    const toVersion = declared ? Math.max(fromVersion, request.version as number) : fromVersion
    const dropped = request.dropped ?? 'keep'
    if (dropped !== 'keep' && dropped !== 'remove') {
      throw new Error("dropped must be 'keep' or 'remove'.")
    }
    const stored = await this.storage.listItems(id)
    const plan = planDeckUpdate(stored, items)
    const gone = new Set(plan.remove)
    const goneCards = stored.filter(card => gone.has(card.id))
    const available =
      toVersion > fromVersion ||
      plan.add.length + plan.change.length > 0 ||
      (dropped === 'remove' && plan.remove.length > 0)
    const summary: DeckUpdateSummary = {
      added: plan.add.length,
      changed: plan.change.length,
      dropped: plan.remove.length,
      droppedWithProgress: goneCards.filter(card => card.srs_state !== 'new').length,
      unchanged: plan.unchanged,
      fromVersion,
      toVersion,
      available,
    }
    if (request.dryRun) {
      const byId = new Map(stored.map(card => [card.id, card]))
      const preview = (item: DatasetItem): CardPreview => ({
        characters: item.characters,
        meanings: item.meanings || [],
        readings: item.readings || [],
        audio: item.audio || null,
      })
      summary.cards = {
        added: plan.add.map(preview),
        changed: plan.change.map(({ id: cardId, item }) => ({
          ...preview(item),
          changes: describeChanges(byId.get(cardId)!, item),
        })),
        dropped: goneCards.map(card => ({
          characters: card.characters,
          meanings: card.meanings,
          readings: card.readings,
          audio: card.audio,
          progress: card.srs_state,
        })),
      }
    }

    const glyph =
      typeof request.glyph === 'string' && request.glyph.trim() ? request.glyph.trim() : null
    const description =
      typeof request.description === 'string' && request.description.trim()
        ? request.description.trim()
        : null
    const entry: DatasetConfig = {
      ...installed.entry,
      schemaVersion: DECK_SCHEMA_VERSION,
      version: toVersion,
      ...(description ? { description } : {}),
      ...(glyph ? { display: { ...installed.entry.display, glyph } } : {}),
    }
    const dataset = { ...entry, source: installed.source, origin: installed.origin }
    if (request.dryRun || !available) {
      return { dataset, summary, applied: false }
    }

    const now = this.now()
    const content = (item: DatasetItem) => ({
      type: item.type ?? 'vocabulary',
      level: item.level || 1,
      characters: item.characters,
      readings: item.readings || [],
      meanings: item.meanings || [],
      audio: item.audio || null,
      key: item.key ?? null,
    })
    await this.storage.updateInstalledDeck(
      { ...installed, entry },
      {
        add: plan.add.map(item => this.toNewItem(entry, item, now)),
        change: plan.change.map(({ id: itemId, item }) => ({ id: itemId, content: content(item) })),
        remove: dropped === 'remove' ? plan.remove : [],
      }
    )
    this.registryCache = null
    return { dataset, summary, applied: true }
  }

  /** Remove a deck the person added, with all its progress. Built-in decks can only be hidden. */
  async removeDeck(id: string): Promise<void> {
    const dataset = (await this.registry()).byId.get(id)
    if (!dataset) {
      throw new NotFoundError(`Deck '${id}' not found`)
    }
    if (dataset.source === 'builtin') {
      throw new Error('Built-in decks can’t be removed. You can hide them instead.')
    }
    await this.storage.removeInstalledDeck(id)
    this.registryCache = null
  }

  /** The validated registry, cached so per-answer lookups stay cheap; retried on failure. */
  private registry(): Promise<Registry> {
    this.registryCache ??= Promise.all([this.source.list(), this.storage.listInstalledDecks()])
      .then(([entries, installed]) => {
        const builtIn = normalizeRegistry(entries)
        const datasets = builtIn.datasets.map((dataset): DatasetConfig => ({
          ...dataset,
          source: 'builtin',
        }))
        const warnings = [...builtIn.warnings]
        const taken = new Set(datasets.map(dataset => dataset.id))
        for (const deck of installed) {
          const { dataset, warnings: problems } = normalizeDataset(
            { ...deck.entry, id: deck.id },
            `deck '${deck.id}'`
          )
          if (!dataset) {
            warnings.push(...problems)
            continue
          }
          if (taken.has(dataset.id)) {
            warnings.push(`Skipped deck '${dataset.id}': a built-in deck already uses that id.`)
            continue
          }
          taken.add(dataset.id)
          datasets.push({ ...dataset, source: deck.source, origin: deck.origin })
        }
        return { datasets, warnings, byId: new Map(datasets.map(dataset => [dataset.id, dataset])) }
      })
      .catch(error => {
        this.registryCache = null
        throw error
      })
    return this.registryCache
  }
}
