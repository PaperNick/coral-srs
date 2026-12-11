import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_SRS_SEED,
  defaultSrsConfig,
  formatDuration,
  parseDuration,
  resolveSeedConfig,
  stageName,
} from '../../shared/domain/srs'
import type { DatasetConfig, DatasetSrsConfig, SrsStageColor } from '../../shared/types'
import type { DatasetSource } from '../../shared/datasets/types'
import { SrsService } from '../../shared/service/srs-service'
import { SqliteStorage } from '../src/storage/sqlite'

const HOUR = 60 * 60 * 1000

const EMPTY_SOURCE: DatasetSource = {
  async list() {
    return []
  },
  async items() {
    return []
  },
}

const CUSTOM_DATASET: DatasetConfig = {
  id: 'custom',
  name: 'Custom',
  language: 'ko',
  file: 'custom.json',
  mode: 'srs',
  type: 'vocabulary',
  srs: {
    stages: [
      { name: 'One', interval: '1h' },
      { name: 'Two', interval: '2h' },
    ],
    lapse: { resetTo: 0, delay: '5m' },
    labels: { new: 'Fresh', reef: 'Done' },
  },
}

const CUSTOM_SOURCE: DatasetSource = {
  async list() {
    return [CUSTOM_DATASET]
  },
  async items() {
    return []
  },
}

describe('duration parsing', () => {
  it('parses supported units', () => {
    assert.equal(parseDuration('500ms'), 500)
    assert.equal(parseDuration('10m'), 10 * 60 * 1000)
    assert.equal(parseDuration('4h'), 4 * HOUR)
    assert.equal(parseDuration('1d'), 24 * HOUR)
    assert.equal(parseDuration('2w'), 14 * 24 * HOUR)
  })

  it('formats milliseconds for the editor', () => {
    assert.equal(formatDuration(500), '500ms')
    assert.equal(formatDuration(10 * 60 * 1000), '10m')
    assert.equal(formatDuration(90 * 60 * 1000), '90m')
    assert.equal(formatDuration(2 * 24 * HOUR), '2d')
  })

  it('rejects invalid durations', () => {
    assert.throws(() => parseDuration('4'), /Invalid SRS interval/)
    assert.throws(() => parseDuration('0h'), /greater than zero/)
  })
})

describe('resolveSeedConfig', () => {
  it('falls back to the built-in ladder when no config is provided', () => {
    assert.equal(resolveSeedConfig(), DEFAULT_SRS_SEED)
    assert.equal(resolveSeedConfig({ stages: [] }), DEFAULT_SRS_SEED)
  })

  it('resolves custom stages, lapse, and labels', () => {
    const seed = resolveSeedConfig(CUSTOM_DATASET.srs)
    assert.equal(seed.stages.length, 2)
    assert.equal(seed.stages[1].interval, 2 * HOUR)
    assert.equal(seed.lapseDelay, 5 * 60 * 1000)
    assert.equal(seed.newLabel, 'Fresh')
    assert.equal(seed.reefLabel, 'Done')
  })

  it('normalizes names, labels, and categories from untrusted JSON', () => {
    const seed = resolveSeedConfig({
      stages: [
        { name: '  ', interval: '1h', color: 'sun' },
        {
          name: ' Two ',
          interval: '2h',
          color: 'bogus' as SrsStageColor,
        },
      ],
      labels: { new: '  ', reef: ' Done ' },
    })
    assert.equal(seed.stages[0].name, 'Stage 1')
    assert.equal(seed.stages[0].color, 'sun')
    assert.equal(seed.stages[1].name, 'Two')
    assert.equal(seed.stages[1].color, undefined)
    assert.equal(seed.newLabel, 'New')
    assert.equal(seed.reefLabel, 'Done')
  })

  it('treats a non-array stages value as absent', () => {
    const malformed = { stages: 'nope' } as unknown as DatasetSrsConfig
    assert.equal(resolveSeedConfig(malformed), DEFAULT_SRS_SEED)
  })

  it('rejects an out-of-range lapse reset', () => {
    assert.throws(
      () =>
        resolveSeedConfig({
          stages: [{ name: 'One', interval: '1h' }],
          lapse: { resetTo: 1 },
        }),
      /lapse\.resetTo/
    )
  })
})

describe('stageName', () => {
  it('labels new, learning, and reef-word states', () => {
    const config = defaultSrsConfig()
    assert.equal(stageName(config, 'new', null), 'New')
    assert.equal(stageName(config, 'reef', null), 'Reef words')
    assert.equal(stageName(config, 'learning', config.stages[0].id), 'Step 1')
  })
})

describe('scheduleAfterAnswer', () => {
  let storage: SqliteStorage
  let service: SrsService

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    service = new SrsService(storage, EMPTY_SOURCE)
    await service.init(false)
  })

  afterEach(async () => {
    await storage.close()
  })

  async function insert(state: 'new' | 'learning' | 'reef', stageId: number | null) {
    return storage.insertItem({
      dataset: null,
      type: 'vocabulary',
      level: 1,
      characters: '가',
      readings: [],
      meanings: [],
      audio: null,
      srs_state: state,
      srs_stage_id: stageId,
      available_at: Date.now(),
      created_at: Date.now(),
    })
  }

  it('advances one stage on a correct answer and schedules the next review', async () => {
    const config = await service.srsConfigFor(null)
    const id = await insert('learning', config.stages[0].id)
    const r = await service.scheduleAfterAnswer(
      { id, dataset: null, srs_state: 'learning', srs_stage_id: config.stages[0].id },
      true
    )
    assert.equal(r.state, 'learning')
    assert.equal(r.stageId, config.stages[1].id)
    assert.equal(r.stageName, 'Step 2')
    assert.equal(r.reef, false)
    assert.ok(Math.abs((r.availableAt ?? 0) - Date.now() - 4 * HOUR) < 5000)
    assert.equal((await storage.getItem(id))?.srs_stage_id, config.stages[1].id)
  })

  it('drops to the reset stage on a not-yet answer', async () => {
    const config = await service.srsConfigFor(null)
    const id = await insert('learning', config.stages[5].id)
    const r = await service.scheduleAfterAnswer(
      { id, dataset: null, srs_state: 'learning', srs_stage_id: config.stages[5].id },
      false
    )
    assert.equal(r.state, 'learning')
    assert.equal(r.stageId, config.stages[0].id)
    assert.equal(r.stageName, 'Step 1')
    assert.ok(Math.abs((r.availableAt ?? 0) - Date.now() - 10 * 60 * 1000) < 5000)
    assert.equal((await storage.getItem(id))?.srs_stage_id, config.stages[0].id)
  })

  it('becomes a reef word on the final correct answer', async () => {
    const config = await service.srsConfigFor(null)
    const last = config.stages[config.stages.length - 1]
    const id = await insert('learning', last.id)
    const r = await service.scheduleAfterAnswer(
      { id, dataset: null, srs_state: 'learning', srs_stage_id: last.id },
      true
    )
    assert.equal(r.state, 'reef')
    assert.equal(r.stageId, null)
    assert.equal(r.stageName, 'Reef words')
    assert.equal(r.reef, true)
    assert.equal(r.availableAt, null)
    const row = await storage.getItem(id)
    assert.equal(row?.srs_state, 'reef')
    assert.equal(row?.srs_stage_id, null)
  })

  it('leaves an already-reef item reef', async () => {
    const id = await insert('reef', null)
    const r = await service.scheduleAfterAnswer(
      { id, dataset: null, srs_state: 'reef', srs_stage_id: null },
      true
    )
    assert.equal(r.state, 'reef')
    assert.equal(r.reef, true)
  })
})

describe('per-dataset SRS config', () => {
  let storage: SqliteStorage
  let service: SrsService

  beforeEach(async () => {
    storage = new SqliteStorage(':memory:')
    service = new SrsService(storage, CUSTOM_SOURCE)
    await service.init(false)
  })

  afterEach(async () => {
    await storage.close()
  })

  async function insert(configStageId: number | null, state: 'learning' | 'reef' = 'learning') {
    return storage.insertItem({
      dataset: CUSTOM_DATASET.id,
      type: 'vocabulary',
      level: 1,
      characters: '가',
      readings: [],
      meanings: [],
      audio: null,
      srs_state: state,
      srs_stage_id: configStageId,
      available_at: Date.now(),
      created_at: Date.now(),
    })
  }

  it('seeds the dataset config from the registry source', async () => {
    const config = await service.srsConfigFor(CUSTOM_DATASET.id)
    assert.equal(config.stages.length, 2)
    assert.equal(config.stages[1].name, 'Two')
    assert.equal(config.labels.new, 'Fresh')
    assert.equal(config.labels.reef, 'Done')
    assert.equal(config.lapse.resetTo, config.stages[0].id)
  })

  it('uses the dataset ladder and lapse settings', async () => {
    const config = await service.srsConfigFor(CUSTOM_DATASET.id)
    const first = config.stages[0]
    const id = await insert(first.id)
    const advanced = await service.scheduleAfterAnswer(
      { id, dataset: CUSTOM_DATASET.id, srs_state: 'learning', srs_stage_id: first.id },
      true
    )
    assert.equal(advanced.stageId, config.stages[1].id)
    assert.equal(advanced.stageName, 'Two')
    assert.ok(Math.abs((advanced.availableAt ?? 0) - Date.now() - 2 * HOUR) < 5000)

    const reset = await service.scheduleAfterAnswer(
      {
        id,
        dataset: CUSTOM_DATASET.id,
        srs_state: 'learning',
        srs_stage_id: config.stages[1].id,
      },
      false
    )
    assert.equal(reset.stageId, config.stages[0].id)
    assert.equal(reset.stageName, 'One')
    assert.ok(Math.abs((reset.availableAt ?? 0) - Date.now() - 5 * 60 * 1000) < 5000)
  })

  it('becomes a reef word after the dataset final stage', async () => {
    const config = await service.srsConfigFor(CUSTOM_DATASET.id)
    const last = config.stages[config.stages.length - 1]
    const id = await insert(last.id)
    const r = await service.scheduleAfterAnswer(
      { id, dataset: CUSTOM_DATASET.id, srs_state: 'learning', srs_stage_id: last.id },
      true
    )
    assert.equal(r.state, 'reef')
    assert.equal(r.stageName, 'Done')
    assert.equal(r.availableAt, null)
  })

  it('saves a whole ladder in one go: adds a step, then edits it', async () => {
    const before = await service.srsConfigFor(CUSTOM_DATASET.id)
    const [one, two] = before.stages
    const ladder = [
      { id: one.id, name: one.name, interval: '1h' },
      { id: two.id, name: two.name, interval: '2h' },
    ]

    const added = await service.saveSrsSteps(CUSTOM_DATASET.id, {
      steps: [...ladder, { name: 'Three', interval: '3h', color: 'sea' }],
    })
    const three = added.stages[2]
    assert.equal(three.name, 'Three')
    assert.equal(three.interval, 3 * HOUR)
    assert.equal(three.position, 2)

    const updated = await service.saveSrsSteps(CUSTOM_DATASET.id, {
      steps: [...ladder, { id: three.id, name: 'Three (slow)', interval: '6h' }],
    })
    const changed = updated.stages.find(stage => stage.id === three.id)
    assert.equal(changed?.name, 'Three (slow)')
    assert.equal(changed?.interval, 6 * HOUR)
    assert.ok(updated.version > before.version)
  })

  it('accepts a ladder that is only valid as a whole, and rejects one that is not', async () => {
    const [one, two] = (await service.srsConfigFor(CUSTOM_DATASET.id)).stages

    // Step 1 moves past step 2's old interval, but step 2 moves on too: fine as a whole.
    const longer = await service.saveSrsSteps(CUSTOM_DATASET.id, {
      steps: [
        { id: one.id, name: 'One', interval: '5h' },
        { id: two.id, name: 'Two', interval: '9h' },
      ],
    })
    assert.deepEqual(
      longer.stages.map(stage => stage.interval),
      [5 * HOUR, 9 * HOUR]
    )

    const before = await service.srsConfigFor(CUSTOM_DATASET.id)
    await assert.rejects(
      service.saveSrsSteps(CUSTOM_DATASET.id, {
        steps: [
          { id: one.id, name: 'One', interval: '12h' },
          { id: two.id, name: 'Two', interval: '9h' },
        ],
      }),
      /Step 2 "Two" must come back later than step 1 "One"/
    )
    const after = await service.srsConfigFor(CUSTOM_DATASET.id)
    assert.deepEqual(after.stages, before.stages)
    assert.equal(after.version, before.version)
  })

  it('deletes a step after moving its items', async () => {
    const config = await service.srsConfigFor(CUSTOM_DATASET.id)
    const id = await insert(config.stages[0].id)

    const impact = await service.srsStageImpact(CUSTOM_DATASET.id, config.stages[0].id)
    assert.equal(impact.stageId, config.stages[0].id)
    assert.equal(impact.stageName, 'One')
    assert.equal(impact.learning, 1)
    assert.equal(impact.due, 1)

    const next = await service.saveSrsSteps(CUSTOM_DATASET.id, {
      steps: [{ id: config.stages[1].id, name: 'Two', interval: '2h' }],
      removals: { [config.stages[0].id]: { action: 'move', targetStageId: config.stages[1].id } },
    })
    assert.equal(next.stages.length, 1)
    assert.equal(next.stages[0].id, config.stages[1].id)
    assert.equal((await storage.getItem(id))?.srs_stage_id, config.stages[1].id)
  })
})
