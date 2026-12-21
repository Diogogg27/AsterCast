import { normalize } from "./commandSearch";

export type Favorite = Awaited<ReturnType<typeof window.aster.links>>[number];
export type FavoriteFolder = {
  id: string;
  name: string;
  browser: string;
  parent: string;
  path: string;
  count: number;
};

export function indexFavorites(links: Favorite[], browser: string) {
  const folders = new Map<string, FavoriteFolder>();
  const urls = new Map<string, Set<string>>();
  const groups = new Map<string, { folder: FavoriteFolder; ancestors: string[]; entries: { item: Favorite; text: string }[] }>();
  for (const item of links) {
    if (browser !== "Todos" && item.browser !== browser) continue;
    const parts = item.folderPath ?? item.folder.split(" / ").filter(Boolean);
    const id = JSON.stringify([item.browser, ...parts]);
    let group = groups.get(id);
    if (!group) {
      const ancestors: string[] = [];
      const path = [item.browser];
      for (const name of parts.length ? parts : ["Sem pasta"]) {
        const parent = path.join(" › ");
        if (parts.length) path.push(name);
        const key = JSON.stringify(path);
        if (!folders.has(key)) {
          folders.set(key, {id:key, name, browser:item.browser, parent, path:parent + " › " + name, count:0});
          urls.set(key, new Set());
        }
        ancestors.push(key);
      }
      group = {folder:folders.get(id)!, ancestors, entries:[]};
      groups.set(id, group);
    }
    for (const key of group.ancestors) urls.get(key)!.add(item.url);
    group.entries.push({item, text:normalize([item.title, item.url, item.folder].join(" "))});
  }
  for (const folder of folders.values()) folder.count = urls.get(folder.id)!.size;
  const options = [...folders.values()].sort((a,b) => a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base", numeric:true}));
  return {options, groups:[...groups.values()]};
}

export function filterFavorites(index: ReturnType<typeof indexFavorites>, folderId: string, search: string) {
  const query = normalize(search);
  const seen = new Set<string>();
  const items: Favorite[] = [];
  const groups: {folder:FavoriteFolder; start:number; count:number}[] = [];
  for (const group of index.groups) {
    if (folderId && !group.ancestors.includes(folderId)) continue;
    const start = items.length;
    for (const {item, text} of group.entries) {
      // A link filed in two places must still be found when either folder is selected.
      if (seen.has(item.url) || (query && !text.includes(query))) continue;
      seen.add(item.url);
      items.push(item);
    }
    if (items.length > start) groups.push({folder:group.folder, start, count:items.length-start});
  }
  return {items, groups};
}
