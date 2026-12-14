import { useSyncExternalStore } from 'react'
import type { SessionMode } from '@shared/types'

/** Hash routes: Back and refresh work on any static host. */
export type Route =
  | { name: 'dashboard' }
  | { name: 'decks' }
  | { name: 'session'; mode: SessionMode; dataset: string }
  | { name: 'practice'; dataset: string }

export const DASHBOARD: Route = { name: 'dashboard' }
export const DECKS: Route = { name: 'decks' }

const safeDecode = (value: string): string => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function parseRoute(hash: string): Route {
  const [kind, ...rest] = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const dataset = rest.length ? safeDecode(rest.join('/')) : ''
  if ((kind === 'lesson' || kind === 'review') && dataset) {
    return { name: 'session', mode: kind, dataset }
  }
  if (kind === 'decks' && !dataset) {
    return DECKS
  }
  if (kind === 'practice' && dataset) {
    return { name: 'practice', dataset }
  }
  return DASHBOARD
}

export function routeToHash(route: Route): string {
  switch (route.name) {
    case 'session':
      return `#/${route.mode}/${encodeURIComponent(route.dataset)}`
    case 'practice':
      return `#/practice/${encodeURIComponent(route.dataset)}`
    case 'decks':
      return '#/decks'
    default:
      return '#/'
  }
}

const listeners = new Set<() => void>()
const notify = () => listeners.forEach(listener => listener())

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  window.addEventListener('hashchange', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
    window.removeEventListener('hashchange', listener)
  }
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parseRoute(hash)
}

export function navigate(route: Route): void {
  window.history.pushState({ coral: true }, '', routeToHash(route))
  notify()
}

/** Replaces the current entry (lesson → review) so Back skips it. */
export function replaceRoute(route: Route): void {
  window.history.replaceState({ coral: true }, '', routeToHash(route))
  notify()
}

/** Leaves like Back to keep history tidy; a direct link has nothing to go back to, so it goes home. */
export function leave(): void {
  if (window.history.state?.coral) {
    window.history.back()
  } else {
    replaceRoute(DASHBOARD)
  }
}

export function routeTitle(route: Route, deckName?: string, deckMissing = false): string {
  const base = 'Coral SRS'
  if (deckMissing) {
    return `Deck not found · ${base}`
  }
  const deck = deckName ? ` · ${deckName}` : ''
  switch (route.name) {
    case 'session':
      return `${route.mode === 'review' ? 'Review' : 'Lesson'}${deck} · ${base}`
    case 'practice':
      return `Practice${deck} · ${base}`
    case 'decks':
      return `Decks · ${base}`
    default:
      return base
  }
}
