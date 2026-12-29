import { useEffect, useRef, type ReactNode } from 'react';

interface Item { key: string; name: string }
type MenuHook = (p: { keyName: string }) => object;
const noMenu: MenuHook = () => ({});

export function Chips({ label, items, value, onPick, menuFor = noMenu, children }: {
  label: string; items: Item[]; value: string; onPick: (key: string) => void;
  /** A hook that gives each chip its long-press menu. */
  menuFor?: MenuHook; children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current, on = b?.querySelector<HTMLElement>('[aria-pressed=true]'); if (!b || !on) return;
    b.scrollTo({ left: on.offsetLeft - b.clientWidth / 2 + on.offsetWidth / 2, behavior: 'instant' });
  }, [value, items.length]);
  return (
    <div className="chips" role="group" aria-label={label} ref={box}>
      {items.map((i) => <Chip key={i.key} item={i} on={i.key === value} pick={() => onPick(i.key)} useMenu={menuFor} />)}
      {children}
    </div>
  );
}
function Chip({ item, on, pick, useMenu }: { item: Item; on: boolean; pick: () => void; useMenu: MenuHook }) {
  return <button aria-pressed={on} onClick={pick} {...useMenu({ keyName: item.key })}>{item.name}</button>;
}
