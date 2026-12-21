import type { Command, CommandCategory } from "./command";

export const groupNames: Record<CommandCategory, string> = {
  Produtividade: "Produtividade",
  Sistema: "Sistema",
  IA: "Assistentes de IA",
  Arquivo: "Atalhos locais",
  Aplicativo: "Aplicativos",
  Cálculo: "Cálculo"
};

export function normalize(text: string) {
  return text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function indexCommands(commands: Command[]) {
  return commands.map(command => ({
    command,
    title: normalize(command.title),
    keywords: normalize(command.keywords.join(" ")),
    group: normalize(groupNames[command.category])
  }));
}

export type CommandGroup = { category: CommandCategory; start: number; items: Command[] };

export function searchCommands(index: ReturnType<typeof indexCommands>, query: string) {
  const phrase = normalize(query);
  const terms = phrase.split(/\s+/);
  const matches = [];
  for (const entry of index) {
    const { title, keywords, group, command } = entry;
    let score = 0;
    for (const term of terms) {
      if (title.startsWith(term)) continue;
      if (title.includes(term)) score += 1;
      else if (keywords.includes(term)) score += 2;
      else if (group.includes(term)) score += 3;
      else { score = Infinity; break; }
    }
    if (score !== Infinity) matches.push({ command, score: title === phrase ? -1 : score });
  }

  // Keep the best match first, including when its category appears late in the catalog.
  matches.sort((a, b) => a.score - b.score);
  const buckets = new Map<CommandCategory, Command[]>();
  for (const { command } of matches) {
    const bucket = buckets.get(command.category);
    if (bucket) bucket.push(command);
    else buckets.set(command.category, [command]);
  }

  const items: Command[] = [];
  const groups: CommandGroup[] = [];
  for (const [category, rows] of buckets) {
    groups.push({ category, start: items.length, items: rows });
    items.push(...rows);
  }
  return { groups, items };
}
