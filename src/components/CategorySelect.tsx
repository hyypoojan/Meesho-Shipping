import React, { useEffect, useMemo, useState } from 'react';

/** [sscat_id, name, "super > category > sub"] */
type Category = [string, string, string];
const LIMIT = 50;

interface Props {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function CategorySelect({ value, onChange, disabled }: Props) {
  const [list, setList] = useState<Category[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  // moti file che etle alag thi load thay
  useEffect(() => {
    import('../data/categories.json').then((m) => setList(m.default as Category[]));
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const found = list.filter(([id, name, path]) => {
      const text = `${id} ${name} ${path}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    // naam ma match thay e pehla
    const rank = ([id, name]: Category) => {
      const n = name.toLowerCase();
      if (id === q || n === q) return 0;
      if (n.startsWith(q)) return 1;
      return words.every((w) => n.includes(w)) ? 2 : 3;
    };
    return q ? found.sort((a, b) => rank(a) - rank(b)) : found;
  }, [list, query]);

  const shown = matches.slice(0, LIMIT);
  const selected = list.find((c) => c[0] === value);
  const selectedText = selected ? `${selected[1]} (${selected[0]}) · ${selected[2]}` : value;

  const pick = (c: Category) => {
    onChange(c[0]);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(shown.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
      setActive(next);
      document.getElementById(`sscat-option-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && open && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-[#57534E]">Category (sscat_id)</span>
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls="sscat-options"
          aria-activedescendant={open && shown[active] ? `sscat-option-${active}` : undefined}
          className="w-full px-2 py-2 bg-white border border-[#E5E0D8] rounded-lg text-sm disabled:opacity-50"
          placeholder={open ? 'Naam lakhi ne search karo' : ''}
          autoComplete="off"
          disabled={disabled}
          value={open ? query : selectedText}
          onFocus={() => {
            setQuery('');
            setActive(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {open && !disabled && (
        <ul
          id="sscat-options"
          role="listbox"
          // click pehla input blur na thay
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-30 mt-1 w-full max-h-72 overflow-auto bg-white border border-[#E5E0D8] rounded-lg shadow-lg"
        >
          {shown.map((c, i) => (
            <li
              key={c[0]}
              id={`sscat-option-${i}`}
              role="option"
              aria-selected={c[0] === value}
              className={`px-3 py-2 cursor-pointer ${i === active ? 'bg-[#F6F4F0]' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(c)}
            >
              <span className="font-medium">{c[1]}</span> <span className="text-[#78716C]">({c[0]})</span>
              <span className="block text-xs text-[#78716C]">{c[2]}</span>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-[#78716C]">Kai na malyu</li>}
          {matches.length > LIMIT && (
            <li className="px-3 py-2 text-xs text-[#78716C]">
              {matches.length} mathi {LIMIT} dekhay che, vadhu lakho
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
