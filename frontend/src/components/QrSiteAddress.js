import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Input } from './ui/input';
import { Button } from './ui/button';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const originOf = (url) => { try { return new URL(url).origin; } catch { return 'https://yourwebsite.be'; } };

// Lets the editor tell Clara how its own website addresses articles, so article QR redirects resolve.
export const QrSiteAddress = ({ article, defaultUrl, onSaved }) => {
  const [tpl, setTpl] = useState(article.url_template || `${originOf(defaultUrl)}/nieuws/{slug}`);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await axios.put(`${API}/qr-article-url-template`, { content_id: article.id, template: tpl.trim() });
      toast.success('Website address saved');
      onSaved();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Could not save the website address');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1.5 rounded-md border border-amber-200 bg-amber-50/60 p-2.5" data-testid="qr-site-address">
      <p className="text-[11px] leading-snug text-amber-800">
        Enter where this site's website shows its articles (applies to all articles of this site) — <code>{'{slug}'}</code> is replaced by the article's slug.
      </p>
      <div className="flex gap-2">
        <Input value={tpl} onChange={(e) => setTpl(e.target.value)} className="h-8 text-xs" data-testid="qr-site-address-input" />
        <Button size="sm" onClick={save} disabled={busy || !tpl.includes('{slug}')} className="h-8 bg-[#7380b6] hover:bg-[#5f6ba3]" data-testid="qr-site-address-save">Save</Button>
      </div>
    </div>
  );
};
