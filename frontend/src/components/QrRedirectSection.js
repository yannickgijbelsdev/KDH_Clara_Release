import { Input } from './ui/input';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { QrArticlePicker } from './QrArticlePicker';

const MODES = [['article', 'Clara article'], ['custom', 'Other page (URL)']];

const ArticleTarget = ({ cfg, set, tracking }) => (
  <>
    <QrArticlePicker articleId={cfg.articleId} articleTitle={cfg.articleTitle} wpSiteId={cfg.wpSiteId}
      defaultUrl={cfg.fallbackUrl || cfg.text}
      onPick={(a, site) => set({ articleId: a.id, articleTitle: a.title || '', wpSiteId: site || '' })} />
    {tracking?.destination_type === 'article' && tracking.target_content_id === cfg.articleId && tracking.article_available && (
      <p className="text-[11px] text-zinc-500" data-testid="qr-article-live-url">Currently redirects to {tracking.target_url}</p>
    )}
    <div className="space-y-1.5">
      <Label className="text-xs text-zinc-600">Fallback URL when the article is deleted or offline (optional)</Label>
      <Input value={cfg.fallbackUrl} onChange={(e) => set({ fallbackUrl: e.target.value })}
        placeholder={`Defaults to ${cfg.text.trim()}`} className="h-9" data-testid="qr-fallback-input" />
    </div>
  </>
);

const CustomTarget = ({ cfg, set, tracking }) => (
  <div className="space-y-1.5">
    <Label className="text-xs text-zinc-600">Redirect scans to this page</Label>
    <Input value={cfg.redirectUrl} onChange={(e) => set({ redirectUrl: e.target.value })}
      placeholder="https://… (for example the article page on your website)" className="h-9" data-testid="qr-redirect-url-input" />
    {tracking?.destination_type !== 'article' && tracking?.fallback_url && (
      <p className="text-[11px] text-zinc-500" data-testid="qr-redirect-live-url">Currently redirects to {tracking.target_url}</p>
    )}
  </div>
);

export const QrRedirectSection = ({ cfg, set, tracking }) => {
  const on = cfg.destType === 'article' || cfg.destType === 'custom';
  return (
    <div className="space-y-3 rounded-md border border-zinc-200 p-3" data-testid="qr-redirect-section">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label className="text-sm text-zinc-800">Redirect the tracking link</Label>
          <p className="text-[11px] leading-snug text-emerald-700" data-testid="qr-dest-stable-note">
            The QR code does not change — scans of the tracking link are sent to the page you choose here.
          </p>
        </div>
        <Switch checked={on} onCheckedChange={(v) => set({ destType: v ? 'article' : 'url' })} data-testid="qr-redirect-toggle" />
      </div>
      {on && (
        <>
          <div className="inline-flex rounded-md border border-zinc-200 p-0.5" data-testid="qr-redirect-mode">
            {MODES.map(([id, label]) => (
              <button key={id} type="button" onClick={() => set({ destType: id })} data-testid={`qr-redirect-mode-${id}`}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${cfg.destType === id ? 'bg-[#7380b6] text-white' : 'text-zinc-600 hover:bg-zinc-50'}`}>{label}</button>
            ))}
          </div>
          {cfg.destType === 'article'
            ? <ArticleTarget cfg={cfg} set={set} tracking={tracking} />
            : <CustomTarget cfg={cfg} set={set} tracking={tracking} />}
        </>
      )}
    </div>
  );
};
