import type {
  DatasetConfig,
  DatasetItem,
  DatasetSummary,
  DatasetsResponse,
  InstallDeckRequest,
  InstalledDeck,
  QuestionType,
  ResolvedSrsConfig,
  ScheduleResult,
  SrsStageImpactResponse,
  SrsStepsSaveRequest,
  StageSummary,
  UpdateDeckRequest,
  UpdateDeckResponse,
  DeckUpdateSummary,
  CardPreview,
} from '../types'
import type { DatasetSource } from '../datasets/types'
import type {
  DatasetStatistics,
  ItemUpdate,
  ListOptions,
  NewItem,
  StoredItem,
  Storage,
} from '../storage/types'
import { DEFAULT_LESSON_SIZE, normalizeDataset, normalizeRegistry } from '../domain/datasets'
import {
  askableKinds,
  describeChanges,
  describeItems,
  normalizeDeckUrl,
  planDeckUpdate,
  readItems,
} from '../domain/decks'
import { ConflictError, NotFoundError } from '../domain/errors'
import { defaultSrsConfig, nextSchedule, resolveSeedConfig, stageName } from '../domain/srs'
import { planStepsSave } from '../domain/steps'

/** Reserved dataset id used when an item has no dataset. */
const DEFAULT_CONFIG_DATASET = '__default__'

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
 * of the concrete implementations.
 */
export class SrsService {
  constructor(
    private readonly storage: Storage,
    private readonly source: DatasetSource,
    private readonly now: () => number = Date.now
  ) {}

  private registryCache: Promise<Registry> | null = null

  /** Open the storage and seed any registered dataset that has no items yet. */
  async init(seedDatasets = true): Promise<void> {
    await this.storage.init()
    if (seedDatasets) {
      await this.seed()
      await this.seedSrsConfigs()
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

    const stats = await this.storage.datasetStatistics(this.now())
    const byDataset = new Map(stats.map(entry => [entry.dataset, entry]))
    return Promise.all(
      registered.map(async dataset => {
        const config =
          dataset.mode === 'srs'
            ? await this.ensureSrsConfig(dataset.id)
            : defaultSrsConfig(dataset.id)
        return this.summarize(dataset, byDataset.get(dataset.id), config)
      })
    )
  }

  async stats(): Promise<DatasetsResponse> {
    const { warnings } = await this.registry()
    const datasets = await this.datasets()
    return warnings.length > 0 ? { datasets, warnings } : { datasets }
  }

  /** Resolve a dataset's persisted SRS config, seeding it on first use. */
  async srsConfigFor(datasetId: string | null): Promise<ResolvedSrsConfig> {
    return this.ensureSrsConfig(datasetId ?? DEFAULT_CONFIG_DATASET)
  }

  /**
   * Save a deck's review steps as one storage transaction. The whole ladder is checked first
   * (names, order, where removed steps' words go), so a bad request writes nothing.
   */
  async saveSrsSteps(datasetId: string, request: SrsStepsSaveRequest): Promise<ResolvedSrsConfig> {
    const config = await this.ensureSrsConfig(datasetId)
    const plan = planStepsSave(config, request)
    if (plan.add.length + plan.update.length + plan.remove.length === 0) {
      return config
    }
    return this.storage.saveSrsStages(datasetId, plan)
  }

  async srsStageImpact(datasetId: string, stageId: number): Promise<SrsStageImpactResponse> {
    const config = await this.ensureSrsConfig(datasetId)
    const stage = config.stages.find(candidate => candidate.id === stageId)
    if (!stage) {
      throw new NotFoundError(`SRS stage ${stageId} not found in dataset '${datasetId}'`)
    }
    const impact = await this.storage.srsStageImpact(datasetId, stageId, this.now())
    return { stageId, stageName: stage.name, ...impact }
  }

  /** Items currently due for review, oldest due first. */
  async dueItems(limit: number, dataset: string): Promise<StoredItem[]> {
    return this.storage.dueItems(dataset, this.now(), limit)
  }

  /** The next not-yet-learned items for a lesson, as many as the deck's lesson size. */
  async lessonItems(dataset: string): Promise<StoredItem[]> {
    const config = (await this.registry()).byId.get(dataset)
    return this.storage.newItems(dataset, config?.srs?.lessonSize ?? DEFAULT_LESSON_SIZE)
  }

  /** Every item in a dataset, in insertion order, optionally paged. */
  async practiceItems(dataset: string, options?: ListOptions): Promise<StoredItem[]> {
    return this.storage.listItems(dataset, options)
  }

  async getItem(id: number): Promise<StoredItem | undefined> {
    return this.storage.getItem(id)
  }

  async scheduleAfterAnswer(
    item: Pick<StoredItem, 'id' | 'dataset' | 'srs_state' | 'srs_stage_id'>,
    correct: boolean
  ): Promise<ScheduleResult> {
    const config = await this.srsConfigFor(item.dataset)
    const schedule = nextSchedule(item, correct, config, this.now())
    await this.storage.updateItem(item.id, {
      srs_state: schedule.state,
      srs_stage_id: schedule.stageId,
      available_at: schedule.availableAt,
    })
    return schedule
  }

  /** Mark new items as learned and schedule their first review immediately. */
  async learnItems(ids: number[], now = this.now()): Promise<number> {
    if (ids.length === 0) {
      return 0
    }

    const updates: ItemUpdate[] = []
    const configs = new Map<string, ResolvedSrsConfig>()

    for (const id of ids) {
      const item = await this.storage.getItem(id)
      if (!item || item.srs_state !== 'new') {
        continue
      }

      const datasetId = item.dataset ?? ''
      let config = configs.get(datasetId)
      if (!config) {
        config = await this.srsConfigFor(item.dataset)
        configs.set(datasetId, config)
      }

      const first = config.stages[0]
      if (!first) {
        continue
      }
      updates.push({
        id,
        patch: { srs_state: 'learning', srs_stage_id: first.id, available_at: now },
      })
    }

    await this.storage.updateItems(updates)
    return updates.length
  }

  async recordReview(
    item: Pick<StoredItem, 'id' | 'dataset' | 'srs_state' | 'srs_stage_id'>,
    questionType: QuestionType,
    input: string,
    correct: boolean
  ): Promise<void> {
    const config = await this.srsConfigFor(item.dataset)
    await this.storage.insertReview({
      item_id: item.id,
      dataset: item.dataset,
      question_type: questionType,
      input,
      correct,
      srs_state_after: item.srs_state,
      srs_stage_id: item.srs_stage_id,
      srs_stage_name: stageName(config, item.srs_state, item.srs_stage_id),
      answered_at: this.now(),
    })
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
      srs_stage_id: null,
      available_at: null,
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
      srs_stage_id: null,
      available_at: null,
      created_at: now,
    }))
    return this.storage.replaceDataset(dataset, items)
  }

  /** Bulk item update used by dataset sync scripts. */
  async updateItems(updates: ItemUpdate[]): Promise<void> {
    await this.storage.updateItems(updates)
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
      srs_stage_id: null,
      available_at: null,
      created_at: now,
    }
  }

  private summarize(
    dataset: DatasetConfig,
    stats: DatasetStatistics | undefined,
    config: ResolvedSrsConfig
  ): DatasetSummary {
    const total = stats?.total ?? 0
    const summary: DatasetSummary = { ...dataset, total }
    if (dataset.mode !== 'srs') {
      return summary
    }

    const newCount = stats?.newCount ?? 0
    const reef = stats?.reef ?? 0
    summary.new = newCount
    summary.reef = reef
    summary.learning = total - newCount - reef
    summary.due = stats?.due ?? 0
    summary.stages = config.stages.map((stage): StageSummary => ({
      id: stage.id,
      stage: stage.position,
      name: stage.name,
      count: stats?.stageCounts.get(stage.id) ?? 0,
      interval: stage.interval,
      color: stage.color,
    }))
    return summary
  }

  private async seedSrsConfigs(): Promise<void> {
    for (const dataset of (await this.registry()).datasets) {
      if (dataset.mode === 'srs') {
        await this.ensureSrsConfig(dataset.id)
      }
    }
  }

  private async ensureSrsConfig(datasetId: string): Promise<ResolvedSrsConfig> {
    const existing = await this.storage.getSrsConfig(datasetId)
    if (existing) {
      return existing
    }
    const dataset = (await this.registry()).byId.get(datasetId)
    return this.storage.seedSrsConfig(datasetId, resolveSeedConfig(dataset?.srs))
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
          } else if (taken.has(dataset.id)) {
            warnings.push(`Skipped deck '${dataset.id}': a built-in deck already uses that id.`)
          } else {
            taken.add(dataset.id)
            datasets.push({ ...dataset, source: deck.source, origin: deck.origin })
          }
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
