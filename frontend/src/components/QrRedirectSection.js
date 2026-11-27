import { Input } from './ui/input';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { QrArticlePicker } from './QrArticlePicker';

export const QrRedirectSection = ({ cfg, set, tracking, isArticle }) => (
  <div className="space-y-3 rounded-md border border-zinc-200 p-3" data-testid="qr-redirect-section">
    <div className="flex items-center justify-between gap-3">
      <div>
        <Label className="text-sm text-zinc-800">Redirect the tracking link to a Clara article</Label>
        <p className="text-[11px] leading-snug text-emerald-700" data-testid="qr-dest-stable-note">
          The QR code does not change — scans of the tracking link are sent to the article instead.
        </p>
      </div>
      <Switch checked={isArticle} onCheckedChange={(v) => set({ destType: v ? 'article' : 'url' })} data-testid="qr-redirect-toggle" />
    </div>
    {isArticle && (
      <>
        <QrArticlePicker articleId={cfg.articleId} articleTitle={cfg.articleTitle} wpSiteId={cfg.wpSiteId}
          onPick={(a, site) => set({ articleId: a.id, articleTitle: a.title || '', wpSiteId: site || '' })} />
        {tracking?.destination_type === 'article' && (
          <p className={`text-[11px] ${tracking.article_available === false ? 'text-amber-700' : 'text-zinc-500'}`} data-testid="qr-article-live-url">
            {tracking.article_available === false ? 'Article is offline — scans go to the fallback URL' : `Currently redirects to ${tracking.target_url}`}
          </p>
        )}
        <div className="space-y-1.5">
          <Label className="text-xs text-zinc-600">Fallback URL when the article is deleted or offline (optional)</Label>
          <Input value={cfg.fallbackUrl} onChange={(e) => set({ fallbackUrl: e.target.value })}
            placeholder={`Defaults to ${cfg.text.trim()}`} className="h-9" data-testid="qr-fallback-input" />
        </div>
      </>
    )}
  </div>
);
