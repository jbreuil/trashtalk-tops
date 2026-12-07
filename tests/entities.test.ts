import type { Entity, RankingEntry } from '~/types'
import { describe, expect, it } from 'vitest'
import { entityTypeLabel, isEntityMentioned, mergePlayerCoaches, ubiquitousEntityIds } from '~/utils/entities'

// Minimal fixtures: only the fields the merge logic cares about
const bird: Entity = { entityId: 'larry-bird', name: 'Larry Bird', type: 'player', nbaId: 1449, gamesPlayed: 897 }
const birdCoach: Entity = { entityId: 'larry-bird', name: 'Larry Bird', type: 'coach', gamesCoached: 214, wins: 147, losses: 67 }
const popovich: Entity = { entityId: 'gregg-popovich', name: 'Gregg Popovich', type: 'coach', gamesCoached: 2214, wins: 1390, losses: 824 }
const lebron: Entity = { entityId: 'lebron-james', name: 'LeBron James', type: 'player', nbaId: 2544, gamesPlayed: 1492 }

describe('mergePlayerCoaches', () => {
  it('merges a coach into the player with the same entityId', () => {
    const result = mergePlayerCoaches([bird], [birdCoach])

    // Only one entity left for Larry Bird
    expect(result).toHaveLength(1)
    // toMatchObject checks only the listed fields (extra fields are allowed)
    expect(result[0]).toMatchObject({
      entityId: 'larry-bird',
      type: 'player',
      nbaId: 1449,
      gamesPlayed: 897,
      gamesCoached: 214,
      wins: 147,
      losses: 67,
      roles: ['player', 'coach'],
    })
  })

  it('keeps pure players and pure coaches untouched', () => {
    const result = mergePlayerCoaches([lebron], [popovich])

    // toEqual checks deep equality: no roles field added
    expect(result).toEqual([lebron, popovich])
  })

  it('does not mutate the input entities', () => {
    mergePlayerCoaches([bird], [birdCoach])

    expect(bird.roles).toBeUndefined()
    expect(bird.gamesCoached).toBeUndefined()
  })
})

describe('entityTypeLabel', () => {
  it('returns the single type label', () => {
    expect(entityTypeLabel(lebron)).toBe('Joueur')
    expect(entityTypeLabel(popovich)).toBe('Coach')
  })

  it('joins both labels for a player-coach', () => {
    const [merged] = mergePlayerCoaches([bird], [birdCoach])
    expect(entityTypeLabel(merged)).toBe('Joueur · Coach')
  })
})

describe('isEntityMentioned', () => {
  // Labels that already name the entity: showing the entity would be redundant
  it.each([
    ['LeBron James', 'LeBron James'], // exact name
    ['TJ McConnell', 'T.J. McConnell'], // punctuation differs
    ['Trey Murphy', 'Trey Murphy III'], // suffix omitted
    ['Celtics', 'Boston Celtics'], // team nickname only
    ['PISTONS 1989', 'Detroit Pistons'], // case and year ignored
    ['Shaq - Kobe', 'Shaquille O\'Neal'], // abbreviation (prefix of 3+ letters)
    ['On n\'a pas le droit de critiquer Jokic', 'Nikola Jokić'], // accents ignored
  ])('"%s" mentions %s', (label, name) => {
    expect(isEntityMentioned(label, name)).toBe(true)
  })

  // Labels that describe something else: the entity adds information
  it.each([
    ['41 fautes', 'Rasheed Wallace'],
    ['FLU GAME', 'Michael Jordan'],
    ['Midrange de SGA', 'Shai Gilgeous-Alexander'],
    ['Les Suns 2005', 'Los Angeles Lakers'], // stop words and years never match
  ])('"%s" does not mention %s', (label, name) => {
    expect(isEntityMentioned(label, name)).toBe(false)
  })
})

describe('ubiquitousEntityIds', () => {
  // Helper to build a ranking entry linked to the given entity ids
  function entry(rank: number, ...ids: string[]): RankingEntry {
    return { rank, name: `Entry ${rank}`, entities: ids.map(entityId => ({ entityId, entityType: 'player' })) }
  }

  it('returns the entity linked to every entry (subject of the TOP)', () => {
    const entries = [entry(1, 'kobe-bryant'), entry(2, 'kobe-bryant', 'matt-barnes'), entry(3, 'kobe-bryant')]
    // A Set is compared by content: [...set] turns it into an array
    expect([...ubiquitousEntityIds(entries)]).toEqual(['kobe-bryant'])
  })

  it('returns nothing when no entity appears everywhere', () => {
    const entries = [entry(1, 'lebron-james'), entry(2, 'kobe-bryant')]
    expect(ubiquitousEntityIds(entries).size).toBe(0)
  })

  it('returns nothing when an entry has no entity', () => {
    const entries = [entry(1, 'kobe-bryant'), { rank: 2, name: 'Some moment' }]
    expect(ubiquitousEntityIds(entries).size).toBe(0)
  })

  it('returns nothing for a single-entry ranking', () => {
    // With one entry, every entity would be "ubiquitous": not meaningful
    expect(ubiquitousEntityIds([entry(1, 'kobe-bryant')]).size).toBe(0)
  })
})
