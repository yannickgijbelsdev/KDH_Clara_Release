import { useEffect, useState } from 'react';
import axios from 'axios';
import { FileText, Search, Check } from 'lucide-react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { QrSiteAddress } from './QrSiteAddress';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const SiteUrlInfo = ({ article, defaultUrl, onReload }) => {
  const [edit, setEdit] = useState(false);
  if (edit) return <QrSiteAddress article={article} defaultUrl={defaultUrl} onSaved={() => { setEdit(false); onReload(); }} />;
  return (
    <p className="text-[11px] text-zinc-500" data-testid="qr-article-site-url">
      Scans go to {article.site_url}{' '}
      <button type="button" onClick={() => setEdit(true)} className="font-medium text-[#7380b6] hover:underline" data-testid="qr-site-address-change">Change</button>
    </p>
  );
};

const StationChoice = ({ article, wpSiteId, onPick, defaultUrl, onReload }) => {
  if (!article?.published?.length) {
    if (article.site_url) return <SiteUrlInfo article={article} defaultUrl={defaultUrl} onReload={onReload} />;
    if (!article.is_public) {
      return <p className="text-[11px] text-amber-700" data-testid="qr-article-not-published">This article is not published yet, so scans go to the fallback URL until it is.</p>;
    }
    return <QrSiteAddress article={article} defaultUrl={defaultUrl} onSaved={onReload} />;
  }
  if (article.published.length === 1) return null;
  return (
    <div className="flex flex-wrap gap-1.5" data-testid="qr-article-stations">
      {article.published.map((p) => (
        <button key={p.wp_site_id} type="button" onClick={() => onPick(article, p.wp_site_id)}
          className={`rounded-full border px-2.5 py-0.5 text-[11px] ${wpSiteId === p.wp_site_id ? 'border-[#7380b6] bg-[#7380b6] text-white' : 'border-zinc-200 text-zinc-600'}`}
          data-testid={`qr-article-station-${p.wp_site_id}`}>{p.site_name || 'Website'}</button>
      ))}
    </div>
  );
};

export const QrArticlePicker = ({ articleId, articleTitle, wpSiteId, onPick, defaultUrl }) => {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  // Reopening an existing QR: load the linked article so its station chips are shown
  const reload = () => axios.get(`${API}/qr-article-options`, { params: { id: articleId } })
    .then((r) => { if (r.data.items?.[0]) setSelected(r.data.items[0]); })
    .catch(() => {});
  useEffect(() => {
    if (!articleId || selected?.id === articleId) return;
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId]);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      axios.get(`${API}/qr-article-options`, { params: { search: q } })
        .then((r) => {
          const list = r.data.items || [];
          setItems(list);
          // Pasting an article URL selects that article (and that station) directly
          if (/^https?:\/\//i.test(q.trim()) && list.length === 1) {
            setSelected(list[0]);
            onPick(list[0], r.data.matched_wp_site_id || '');
          }
        })
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const current = selected?.id === articleId ? selected : items.find((a) => a.id === articleId);
  const pick = (a) => { setSelected(a); onPick(a, a.published?.[0]?.wp_site_id || ''); };

  return (
    <div className="space-y-1.5" data-testid="qr-article-picker">
      <Label className="text-xs text-zinc-600">Article</Label>
      {articleId && (
        <div className="flex items-center gap-2 rounded-md border border-[#7380b6]/30 bg-[#7380b6]/5 px-2.5 py-1.5 text-xs text-zinc-800" data-testid="qr-article-selected">
          <FileText className="h-3.5 w-3.5 text-[#7380b6]" /><span className="truncate font-medium">{articleTitle || 'Selected article'}</span>
        </div>
      )}
      {current && <StationChoice article={current} wpSiteId={wpSiteId} onPick={onPick} defaultUrl={defaultUrl} onReload={reload} />}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title or paste the article URL…" className="h-8 pl-8 text-xs" data-testid="qr-article-search" />
      </div>
      <div className="max-h-40 overflow-y-auto rounded-md border border-zinc-200">
        {loading && <p className="px-3 py-2 text-[11px] text-zinc-400">Loading…</p>}
        {!loading && items.length === 0 && <p className="px-3 py-2 text-[11px] text-zinc-400" data-testid="qr-article-empty">No articles found</p>}
        {!loading && items.map((a) => (
          <button key={a.id} type="button" onClick={() => pick(a)}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-zinc-50 ${a.id === articleId ? 'bg-[#7380b6]/10' : ''}`}
            data-testid={`qr-article-option-${a.id}`}>
            <span className="flex-1 truncate text-zinc-800">{a.title || 'Untitled'}</span>
            <span className="text-[10px] text-zinc-400">{a.published?.length ? a.published.map((p) => p.site_name).join(', ') : a.status}</span>
            {a.id === articleId && <Check className="h-3.5 w-3.5 text-[#7380b6]" />}
          </button>
        ))}
      </div>
    </div>
  );
};
