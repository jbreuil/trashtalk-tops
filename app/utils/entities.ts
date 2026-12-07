import type { Entity, RankingEntry } from '~/types'

const TYPE_LABELS: Record<Entity['type'], string> = {
  player: 'Joueur',
  coach: 'Coach',
  team: 'Équipe',
  gm: 'General Manager',
}

/**
 * Merge player-coaches into a single entity.
 * A coach sharing its entityId with a player is the same person (different
 * people are given distinct ids by scripts/coaches.ts): the player entity is
 * kept and enriched with the coaching record. Merged coaches are dropped.
 */
export function mergePlayerCoaches(players: Entity[], coaches: Entity[]): Entity[] {
  const coachById = new Map(coaches.map(c => [c.entityId, c]))
  const playerIds = new Set(players.map(p => p.entityId))

  const merged = players.map((player) => {
    const coach = coachById.get(player.entityId)
    if (!coach)
      return player
    return {
      ...player,
      gamesCoached: coach.gamesCoached,
      wins: coach.wins,
      losses: coach.losses,
      roles: ['player', 'coach'] as Entity['type'][],
    }
  })

  return [...merged, ...coaches.filter(c => !playerIds.has(c.entityId))]
}

/** Display label for an entity type, e.g. "Joueur · Coach" for a player-coach */
export function entityTypeLabel(entity: Entity): string {
  return (entity.roles ?? [entity.type]).map(t => TYPE_LABELS[t]).join(' · ')
}

// Words ignored when matching a ranking label against an entity name
const MENTION_STOP_WORDS = new Set(['les', 'le', 'la', 'de', 'du', 'des', 'et', 'the', 'jr', 'sr', 'ii', 'iii', 'iv'])

/** Lowercase, accent-free words of at least 2 letters, without stop words or pure numbers */
function mentionTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[.']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 2 && !MENTION_STOP_WORDS.has(t) && !/^\d+$/.test(t))
}

/**
 * Whether a ranking entry label already names an entity, so that showing the
 * entity again next to the label would be redundant.
 * True when any word of the entity name appears in the label, either exactly
 * ("Celtics" ~ Boston Celtics) or as an abbreviation of at least 3 letters
 * ("Shaq" ~ Shaquille O'Neal).
 */
export function isEntityMentioned(label: string, entityName: string): boolean {
  const labelTokens = mentionTokens(label)
  return mentionTokens(entityName).some(entityToken =>
    labelTokens.some(t => t === entityToken || (t.length >= 3 && entityToken.startsWith(t))),
  )
}

/**
 * Ids of the entities linked to every entry of a ranking, e.g. Kobe Bryant in
 * "Moments de Kobe Bryant". They are the subject of the TOP, so repeating them
 * on each line is redundant. Empty for rankings with fewer than 2 entries.
 */
export function ubiquitousEntityIds(entries: RankingEntry[]): Set<string> {
  if (entries.length < 2)
    return new Set()
  const idSets = entries.map(e => new Set(e.entities?.map(ref => ref.entityId)))
  return new Set([...idSets[0]!].filter(id => idSets.every(ids => ids.has(id))))
}
