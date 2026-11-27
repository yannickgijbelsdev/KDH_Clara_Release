import { useEffect, useState } from 'react';
import axios from 'axios';
import { FileText, Search, Check } from 'lucide-react';
import { Input } from './ui/input';
import { Label } from './ui/label';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const QrArticlePicker = ({ articleId, articleTitle, onPick }) => {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      axios.get(`${API}/content`, { params: { search: q || undefined } })
        .then((r) => setItems((r.data || []).slice(0, 30)))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="space-y-1.5" data-testid="qr-article-picker">
      <Label className="text-xs text-zinc-600">Article</Label>
      {articleId && (
        <div className="flex items-center gap-2 rounded-md border border-[#7380b6]/30 bg-[#7380b6]/5 px-2.5 py-1.5 text-xs text-zinc-800" data-testid="qr-article-selected">
          <FileText className="h-3.5 w-3.5 text-[#7380b6]" /><span className="truncate font-medium">{articleTitle || 'Selected article'}</span>
        </div>
      )}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search articles…" className="h-8 pl-8 text-xs" data-testid="qr-article-search" />
      </div>
      <div className="max-h-40 overflow-y-auto rounded-md border border-zinc-200">
        {loading && <p className="px-3 py-2 text-[11px] text-zinc-400">Loading…</p>}
        {!loading && items.length === 0 && <p className="px-3 py-2 text-[11px] text-zinc-400" data-testid="qr-article-empty">No articles found</p>}
        {!loading && items.map((a) => (
          <button key={a.id} type="button" onClick={() => onPick(a)}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-zinc-50 ${a.id === articleId ? 'bg-[#7380b6]/10' : ''}`}
            data-testid={`qr-article-option-${a.id}`}>
            <span className="flex-1 truncate text-zinc-800">{a.title || 'Untitled'}</span>
            <span className="text-[10px] uppercase text-zinc-400">{a.status}</span>
            {a.id === articleId && <Check className="h-3.5 w-3.5 text-[#7380b6]" />}
          </button>
        ))}
      </div>
    </div>
  );
};
