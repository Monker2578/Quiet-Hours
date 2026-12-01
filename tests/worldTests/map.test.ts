import { describe, expect, it } from 'vitest';
import { config, loadConfig } from '../../src/core/config';
import { buildSectionGraph } from '../../src/world/map';

describe('section graph (map.ts)', () => {
  it('loads the default dorm graph and computes shortest paths via BFS', () => {
    const graph = buildSectionGraph(config);
    expect(graph.getPlayerSections().map((s) => s.id)).toEqual([
      'dorm',
      'north-hallway',
      'south-hallway',
      'common-room',
      'kitchen',
      'bathroom',
      'balcony',
    ]);

    expect(graph.shortestPath('dorm', 'kitchen')).toEqual([
      'dorm',
      'north-hallway',
      'south-hallway',
      'kitchen',
    ]);

    expect(graph.neighbors('south-hallway')).toEqual([
      'north-hallway',
      'kitchen',
      'common-room',
    ]);
    expect(graph.isAdjacent('dorm', 'north-hallway')).toBe(true);
    expect(graph.isAdjacent('dorm', 'kitchen')).toBe(false);
  });

  it('rejects unknown section IDs on queries', () => {
    const graph = buildSectionGraph(config);
    expect(() => graph.getSection('rooftop')).toThrowError(/Unknown section id/);
    expect(() => graph.neighbors('basement')).toThrowError(/Unknown section id/);
    expect(() => graph.shortestPath('dorm', 'attic')).toThrowError(/Unknown section id/);
  });

  it('rejects asymmetric edges and direct player-to-suite links', () => {
    const asymmetric = structuredClone(config);
    asymmetric.sections.sections[0].adjacent = [];
    expect(() => buildSectionGraph(asymmetric)).toThrowError(/Asymmetric edge/);

    const badSuiteLink = structuredClone(config);
    const dorm = badSuiteLink.sections.sections.find((s) => s.id === 'dorm')!;
    const suite = badSuiteLink.sections.sections.find((s) => s.id === 'suite')!;
    dorm.adjacent.push('suite');
    suite.adjacent.push('dorm');
    expect(() => buildSectionGraph(badSuiteLink)).toThrowError(/cannot connect to "suite"/);
  });

  it('keeps suite unreachable on playerOnly shortestPath queries', () => {
    const graph = buildSectionGraph(config);
    expect(graph.shortestPath('dorm', 'suite', { playerOnly: true })).toEqual([]);
  });

  it('fails config validation if a Milestone 4 tuning block is missing', () => {
    const broken = structuredClone(config);
    delete (broken.tuning as unknown as Record<string, unknown>).player;
    expect(() =>
      loadConfig({
        tuning: broken.tuning,
        sections: broken.sections,
        text: broken.text,
      })
    ).toThrowError(/tuning\.player/);
  });
});