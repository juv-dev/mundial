import { describe, it, expect } from 'vitest'
import { buildKnockout, pathToGlory } from '../../../src/data/knockout'
import { GROUPS } from '../../../src/data/worldcup2026'
import { finished, match, team } from '../helpers'

describe('buildKnockout bracket shape', () => {
  it('should build the 32 knockout matches with slot labels when nothing is played', () => {
    const result = buildKnockout(GROUPS, [])

    expect(result).toHaveLength(32)
    expect(result[0]).toMatchObject({ id: 'KO-73', stage: 'r32', homeSlot: '2° A', awaySlot: '2° B', kickoff: '28 jun' })
    expect(result[1].awaySlot).toBe('3° (A/B/C/D/F)')
    expect(result.find((m) => m.id === 'TP-1')).toMatchObject({
      label: 'Tercer Puesto',
      homeSlot: 'Perdedor P101',
      kickoff: '18 jul',
    })
    expect(result.find((m) => m.id === 'KO-104')).toMatchObject({ label: 'Final', homeSlot: 'Ganador P101' })
    expect(result.find((m) => m.id === 'KO-89')?.label).toBe('8avos · P89')
    expect(result.every((m) => m.home === null && m.away === null)).toBe(true)
  })

  it('should assign third placed teams once 8 thirds qualify', () => {
    const matches = GROUPS.flatMap((g, i) => {
      const [a, b, c, d] = g.teams.map((t) => t.code)
      const thirdGoals = i < 8 ? 1 : 0
      return [
        finished(`${g.name}1`, g.name, a, d, 3, 0),
        finished(`${g.name}2`, g.name, b, d, 2, 0),
        finished(`${g.name}3`, g.name, c, d, thirdGoals, 0),
      ]
    })

    const result = buildKnockout(GROUPS, matches)

    expect(result.find((m) => m.id === 'KO-74')?.home?.code).toBe(GROUPS[4].teams[0].code)
    expect(result.find((m) => m.id === 'KO-74')?.away?.code).toBe(GROUPS[2].teams[2].code)
  })

  it('should propagate losers of the semifinals to the third place match', () => {
    const base = buildKnockout(GROUPS, [])
    const t = (c: string) => team(c)
    const ko = (id: string, home: string, away: string, hs: number, as: number) =>
      match({ id, stage: 'sf', home: t(home), away: t(away), homeScore: hs, awayScore: as, status: 'finished' })
    expect(base).toHaveLength(32)

    const result = buildKnockout(GROUPS, [ko('KO-101', 'X1', 'X2', 2, 1), ko('KO-102', 'Y1', 'Y2', 0, 3)])
    const third = result.find((m) => m.id === 'TP-1')
    const final = result.find((m) => m.id === 'KO-104')

    expect(third).toBeDefined()
    expect(final).toBeDefined()
    expect(third?.home?.code).toBe('X2')
    expect(third?.away?.code).toBe('Y1')
    expect(final?.home?.code).toBe('X1')
    expect(final?.away?.code).toBe('Y2')
  })

  it('should leave a drawn knockout match without a winner', () => {
    const drawn = match({
      id: 'KO-101',
      stage: 'sf',
      home: team('X1'),
      away: team('X2'),
      homeScore: 1,
      awayScore: 1,
      status: 'finished',
    })

    const result = buildKnockout(GROUPS, [drawn])

    expect(result.find((m) => m.id === 'KO-104')?.home).toBeNull()
  })
})

describe('pathToGlory', () => {
  it('should list the rounds a group winner must pass until the final', () => {
    const steps = pathToGlory('A', 1)

    expect(steps.map((s) => s.matchN)).toEqual([79, 92, 99, 102, 104])
    expect(steps[0]).toMatchObject({ stage: 'r32', round: '16avos', matchN: 79, opponent: '3° (C/E/F/H/I)' })
    expect(steps.at(-1)?.stage).toBe('final')
  })

  it('should start a runner-up path against the correct opponent', () => {
    const steps = pathToGlory('A', 2)

    expect(steps[0]).toMatchObject({ matchN: 73, opponent: '2° B' })
  })

  it('should return an empty path for an unknown group', () => {
    expect(pathToGlory('Z', 1)).toEqual([])
  })
})
