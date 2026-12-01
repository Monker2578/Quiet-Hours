import { config as defaultConfig, type GameConfig, type SectionNode } from '../core/config';

export type SectionId =
  | 'dorm'
  | 'north-hallway'
  | 'south-hallway'
  | 'common-room'
  | 'kitchen'
  | 'suite'
  | 'bathroom'
  | 'balcony';

export interface SectionGraph {
  getAllSections(): SectionNode[];
  getPlayerSections(): SectionNode[];
  getSection(id: string): SectionNode;
  hasSection(id: string): boolean;
  neighbors(id: string): SectionId[];
  isAdjacent(a: string, b: string): boolean;
  shortestPath(from: string, to: string, options?: { playerOnly?: boolean }): SectionId[];
}

export function buildSectionGraph(cfg: GameConfig = defaultConfig): SectionGraph {
  const nodes = new Map<string, SectionNode>();

  for (const section of cfg.sections.sections) {
    if (nodes.has(section.id)) {
      throw new Error(`Duplicate section id "${section.id}" in sections config.`);
    }
    nodes.set(section.id, {
      ...section,
      adjacent: [...section.adjacent],
      layout: { ...section.layout },
    });
  }

  // Validate edges: known IDs, symmetric adjacency, and D6 rule (no player section directly connects to suite)
  for (const node of nodes.values()) {
    for (const neighborId of node.adjacent) {
      const neighbor = nodes.get(neighborId);
      if (!neighbor) {
        throw new Error(`Section "${node.id}" references unknown adjacent section "${neighborId}".`);
      }
      if (!neighbor.adjacent.includes(node.id)) {
        throw new Error(`Asymmetric edge between "${node.id}" and "${neighborId}".`);
      }
      if (
        node.playerAccessible &&
        neighbor.id === 'suite' &&
        node.id !== 'common-room'
      ) {
        throw new Error(
          `Invalid graph edge: player section "${node.id}" cannot connect to "suite" (only "common-room" may).`
        );
      }
    }
  }

  const assertKnown = (id: string): SectionNode => {
    const node = nodes.get(id);
    if (!node) {
      throw new Error(`Unknown section id "${id}".`);
    }
    return node;
  };

  return {
    getAllSections(): SectionNode[] {
      return [...nodes.values()];
    },

    getPlayerSections(): SectionNode[] {
      return [...nodes.values()].filter((n) => n.playerAccessible);
    },

    getSection(id: string): SectionNode {
      return assertKnown(id);
    },

    hasSection(id: string): boolean {
      return nodes.has(id);
    },

    neighbors(id: string): SectionId[] {
      const node = assertKnown(id);
      return [...node.adjacent] as SectionId[];
    },

    isAdjacent(a: string, b: string): boolean {
      const nodeA = assertKnown(a);
      assertKnown(b);
      return nodeA.adjacent.includes(b);
    },

    shortestPath(
      from: string,
      to: string,
      options: { playerOnly?: boolean } = {}
    ): SectionId[] {
      const startNode = assertKnown(from);
      const goalNode = assertKnown(to);
      const playerOnly = options.playerOnly ?? false;

      if (playerOnly && (!startNode.playerAccessible || !goalNode.playerAccessible)) {
        return [];
      }

      if (from === to) {
        return [from as SectionId];
      }

      const visited = new Set<string>([from]);
      const parent = new Map<string, string>();
      const queue: string[] = [from];

      while (queue.length > 0) {
        const current = queue.shift()!;
        const currentNode = nodes.get(current)!;

        for (const nextId of currentNode.adjacent) {
          if (visited.has(nextId)) continue;
          const nextNode = nodes.get(nextId)!;
          if (playerOnly && !nextNode.playerAccessible) continue;

          visited.add(nextId);
          parent.set(nextId, current);

          if (nextId === to) {
            const path: SectionId[] = [to as SectionId];
            let cursor = to;
            while (parent.has(cursor)) {
              cursor = parent.get(cursor)!;
              path.unshift(cursor as SectionId);
            }
            return path;
          }

          queue.push(nextId);
        }
      }

      return [];
    },
  };
}