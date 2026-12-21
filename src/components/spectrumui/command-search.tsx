import { CornerDownLeft, SearchX, type LucideIcon } from "lucide-react";
import type { Command } from "../../core/command";
import { groupNames, type CommandGroup } from "../../core/commandSearch";
import { BookmarkButton } from "../ui/Actions";
import "./command-search.css";

type Props = {
  groups: CommandGroup[];
  selected: number;
  look: AppearanceSettings;
  enabled: boolean;
  loading: boolean;
  iconFor: (item: Command) => LucideIcon;
  select: (index: number, pointer?: boolean) => void;
  execute: (item: Command) => void;
  toggle: (item: Command) => void;
};

export function CommandSearch({ groups, selected, look, enabled, loading, iconFor, select, execute, toggle }: Props) {
  return <>
    <div id="command-results" className="command-search" role="grid" aria-label="Resultados da busca">
      {groups.map(({ category, start, items }) => (
        <div role="rowgroup" aria-label={groupNames[category]} key={category}>
          <div className="group-heading" aria-hidden="true">
            {groupNames[category]} <small>{items.length}</small>
          </div>
          {items.map((item, offset) => {
            const index = start + offset;
            const active = index === selected;
            const saved = look.favorites.includes(item.id);
            const Icon = iconFor(item);
            return <div className="launch-row" role="row" id={"command-" + index} key={item.id}
              aria-selected={active} onFocus={() => select(index)}
              onMouseMove={event => {
                if (!active && (event.movementX || event.movementY)) select(index, true);
              }}
              onMouseDown={event => event.preventDefault()}>
              <div role="gridcell">
                <button className={active ? "command selected" : "command"} tabIndex={-1} onClick={() => execute(item)}>
                  {look.icons && (item.icon.startsWith("data:image/")
                    ? <img width={18} height={18} src={item.icon} alt=""/>
                    : <Icon size={18} aria-hidden />)}
                  <span title={item.title}>{item.title}</span>
                  {active && look.hints && <CornerDownLeft size={15} aria-hidden />}
                </button>
              </div>
              <div role="gridcell">
                {(active || saved) && <BookmarkButton enabled={enabled} name={item.title} saved={saved}
                  toggle={() => toggle(item)}/>}
              </div>
            </div>;
          })}
        </div>
      ))}
    </div>
    {!groups.length && <div className="search-empty" role="status">
      <SearchX size={24} aria-hidden />
      {loading ? "Procurando aplicativos…" : "Nenhum resultado encontrado"}
      {!loading && <small>Experimente outro nome ou pressione Esc para voltar.</small>}
    </div>}
  </>;
}
