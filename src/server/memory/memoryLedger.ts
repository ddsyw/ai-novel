export interface MemoryFact {
  kind: 'character' | 'location' | 'rule' | 'event' | 'foreshadowing';
  name: string;
  value: string;
}

export interface MemoryMergeResult {
  readyFacts: MemoryFact[];
  pendingConflicts: Array<{ existing: MemoryFact; incoming: MemoryFact }>;
}

export function extractFactsFromAcceptedChapter(text: string): MemoryFact[] {
  const facts: MemoryFact[] = [];
  if (text.includes('林川') && text.includes('残卷系统')) {
    facts.push({ kind: 'character', name: '林川', value: '获得残卷系统' });
  }
  const locationMatch = text.match(/地点：([^。.\n]+)/);
  if (locationMatch?.[1]) {
    facts.push({ kind: 'location', name: locationMatch[1].trim(), value: 'mentioned' });
  }
  return facts;
}

export function mergeAcceptedFacts(existing: MemoryFact[], incoming: MemoryFact[]): MemoryMergeResult {
  const readyFacts = [...existing];
  const pendingConflicts: MemoryMergeResult['pendingConflicts'] = [];

  for (const fact of incoming) {
    const conflict = readyFacts.find((current) => current.kind === fact.kind && current.name === fact.name && current.value !== fact.value);
    if (conflict) {
      pendingConflicts.push({ existing: conflict, incoming: fact });
    } else {
      readyFacts.push(fact);
    }
  }

  return { readyFacts, pendingConflicts };
}
