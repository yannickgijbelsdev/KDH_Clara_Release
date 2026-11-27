import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Download, Loader2, QrCode, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { Slider } from './ui/slider';
import { DEFAULT_QR, renderQrPng, renderQrSvg, blobToDataUrl, downloadBlob, isUrl } from '../utils/qrRender';
import { QrTrackingPanel } from './QrTrackingPanel';
import { QrArticlePicker } from './QrArticlePicker';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const keyFromUrl = (url) => (url.match(/(editor\/[^?#]+)$/) || [])[1] || '';

const ColorField = ({ label, value, onChange, disabled, testId }) => (
  <div className={`space-y-1.5 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
    <Label className="text-xs text-zinc-600">{label}</Label>
    <div className="flex items-center gap-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
        className="h-9 w-10 shrink-0 cursor-pointer rounded border border-zinc-200 bg-white p-0.5" data-testid={`${testId}-picker`} />
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="h-9 font-mono text-xs" data-testid={`${testId}-input`} />
    </div>
  </div>
);

const OptionToggle = ({ label, checked, onChange, testId, children }) => (
  <div className="rounded-md border border-zinc-200 px-3 py-2.5">
    <div className="flex items-center justify-between gap-3">
      <Label className="text-sm text-zinc-800">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} data-testid={testId} />
    </div>
    {checked && children && <div className="mt-2.5">{children}</div>}
  </div>
);

const LogoPicker = ({ logoDataUrl, uploading, onPick }) => (
  <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-zinc-300 px-3 py-2 hover:border-zinc-400" data-testid="qr-logo-picker">
    {logoDataUrl ? <img src={logoDataUrl} alt="Logo" className="h-8 w-8 rounded object-contain" /> : <Upload className="h-4 w-4 text-zinc-500" />}
    <span className="text-xs text-zinc-600">{uploading ? 'Uploading logo…' : logoDataUrl ? 'Change logo' : 'Upload logo (PNG/JPG/SVG)'}</span>
    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden"
      onChange={(e) => onPick(e.target.files?.[0])} data-testid="qr-logo-input" />
  </label>
);

export const QrCodeDialog = ({ open, initialConfig, contentId, onClose, onInsert }) => {
  const [cfg, setCfg] = useState(DEFAULT_QR);
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [tracking, setTracking] = useState(null);
  const previewUrl = useRef('');
  const set = (patch) => setCfg((c) => ({ ...c, ...patch }));
  const isArticle = cfg.trackingEnabled && cfg.destType === 'article';
  // What gets rendered: in article mode the QR always encodes the tracking link (fallback URL only for the preview)
  const rcfg = isArticle ? { ...cfg, text: tracking?.target_url || cfg.fallbackUrl.trim() } : cfg;

  useEffect(() => {
    if (!open) return;
    const next = { ...DEFAULT_QR, ...(initialConfig || {}) };
    setCfg(next);
    setLogoDataUrl('');
    setTracking(null);
    if (next.qrId) {
      axios.get(`${API}/qr-codes/${next.qrId}`).then((r) => {
        setTracking(r.data);
        // The server is the source of truth for where the short link points
        setCfg((c) => ({
          ...c,
          destType: r.data.destination_type || 'url',
          articleId: r.data.target_content_id || '',
          articleTitle: r.data.target_content_title || '',
          wpSiteId: r.data.target_wp_site_id || '',
          fallbackUrl: r.data.fallback_url || '',
          text: r.data.destination_type === 'article' ? c.text : (r.data.target_url || c.text),
        }));
      }).catch(() => {});
    }
    if (next.logoKey) {
      axios.get(`${API}/uploads/editor-files/raw/${next.logoKey}`, { responseType: 'blob' })
        .then((r) => blobToDataUrl(r.data)).then(setLogoDataUrl)
        .catch(() => toast.error('Could not load the saved logo'));
    }
  }, [open, initialConfig]);

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(async () => {
      try {
        const blob = await renderQrPng(rcfg, 512, logoDataUrl);
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = URL.createObjectURL(blob);
        setPreview(previewUrl.current);
      } catch {
        setPreview('');
      }
    }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, logoDataUrl, open, tracking]);

  const pickLogo = async (file) => {
    if (!file) return;
    setLogoDataUrl(await blobToDataUrl(file));
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await axios.post(`${API}/uploads/editor-files`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      set({ logoKey: keyFromUrl(data.url), logoEnabled: true });
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Logo upload failed');
    } finally {
      setLogoUploading(false);
    }
  };

  // Create/update the tracking record so the QR encodes the short link; returns the config to render.
  const ensureTracking = async () => {
    const link = isArticle || isUrl(cfg.text);
    if (!link || !cfg.trackingEnabled) {
      if (cfg.qrId && tracking?.tracking_enabled) {
        const { data } = await axios.patch(`${API}/qr-codes/${cfg.qrId}`, { tracking_enabled: false });
        setTracking(data);
      }
      return cfg;
    }
    const dest = isArticle
      ? { destination_type: 'article', target_content_id: cfg.articleId, target_wp_site_id: cfg.wpSiteId || '', fallback_url: cfg.fallbackUrl.trim() }
      : { destination_type: 'url', target_url: cfg.text.trim() };
    const label = (cfg.captionEnabled && cfg.caption.trim()) || (isArticle ? cfg.articleTitle : cfg.text.trim());
    const { data } = cfg.qrId
      ? await axios.patch(`${API}/qr-codes/${cfg.qrId}`, { ...dest, tracking_enabled: true })
      : await axios.post(`${API}/qr-codes`, { ...dest, label, content_id: contentId || null, tracking_enabled: true });
    setTracking(data);
    const next = { ...cfg, qrId: data.id, trackingUrl: data.tracking_url };
    setCfg(next);
    return isArticle ? { ...next, text: data.target_url } : next;
  };

  const fileBase = () => `qr-${((isArticle ? cfg.articleTitle : cfg.text) || 'code').replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}`;
  const withTracking = (fn) => async () => {
    try {
      await fn(await ensureTracking());
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Could not create the tracking link');
    }
  };
  const downloadPng = withTracking(async (c) => downloadBlob(await renderQrPng(c, 2048, logoDataUrl), `${fileBase()}.png`));
  const downloadSvg = withTracking(async (c) => downloadBlob(new Blob([await renderQrSvg(c, 1024, logoDataUrl)], { type: 'image/svg+xml' }), `${fileBase()}.svg`));

  const insert = async () => {
    setBusy(true);
    try {
      const finalCfg = await ensureTracking();
      const blob = await renderQrPng(finalCfg, Math.min(2048, finalCfg.size * 2), logoDataUrl);
      const fd = new FormData();
      fd.append('file', blob, `${fileBase()}.png`);
      const { data } = await axios.post(`${API}/uploads/editor-files`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onInsert(data.url, finalCfg);
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Could not save the QR code');
    } finally {
      setBusy(false);
    }
  };

  const destReady = isArticle ? !!cfg.articleId && isUrl(cfg.fallbackUrl) : !!cfg.text.trim();
  const canUse = destReady && !logoUploading && !(cfg.logoEnabled && !logoDataUrl);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto z-[1300]" data-testid="qr-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><QrCode className="h-5 w-5 text-[#7380b6]" />{initialConfig ? 'Edit QR code' : 'Insert QR code'}</DialogTitle>
          <DialogDescription>Generate a QR code for a link or text, style it and place it in the article.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-[1fr_260px]">
          <div className="space-y-4 min-w-0">
            {cfg.trackingEnabled && (
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-600">Destination</Label>
                <div className="inline-flex rounded-md border border-zinc-200 p-0.5" data-testid="qr-dest-switch">
                  {[['url', 'Link'], ['article', 'Clara article']].map(([id, label]) => (
                    <button key={id} type="button" onClick={() => set({ destType: id })}
                      className={`rounded px-3 py-1 text-xs font-medium transition-colors ${cfg.destType === id ? 'bg-[#7380b6] text-white' : 'text-zinc-600 hover:bg-zinc-50'}`}
                      data-testid={`qr-dest-${id}`}>{label}</button>
                  ))}
                </div>
                {cfg.qrId && (
                  <p className="text-[11px] leading-snug text-emerald-700" data-testid="qr-dest-stable-note">
                    The QR code stays the same — changing the destination only updates where the tracking link redirects.
                  </p>
                )}
              </div>
            )}
            {isArticle ? (
              <div className="space-y-3 rounded-md border border-zinc-200 p-3">
                <QrArticlePicker articleId={cfg.articleId} articleTitle={cfg.articleTitle} wpSiteId={cfg.wpSiteId}
                  onPick={(a, site) => set({ articleId: a.id, articleTitle: a.title || '', wpSiteId: site || '' })} />
                {tracking?.destination_type === 'article' && (
                  <p className={`text-[11px] ${tracking.article_available === false ? 'text-amber-700' : 'text-zinc-500'}`} data-testid="qr-article-live-url">
                    {tracking.article_available === false ? 'Article is offline — scans go to the fallback URL' : `Currently redirects to ${tracking.target_url}`}
                  </p>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs text-zinc-600">Fallback URL (used when the article is deleted or offline)</Label>
                  <Input value={cfg.fallbackUrl} onChange={(e) => set({ fallbackUrl: e.target.value })} placeholder="https://yourstation.com" className="h-9" data-testid="qr-fallback-input" />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-600">Link or text</Label>
                <Input autoFocus value={cfg.text} onChange={(e) => set({ text: e.target.value })} placeholder="https://…" data-testid="qr-text-input" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="QR colour" value={cfg.fg} onChange={(fg) => set({ fg })} testId="qr-fg" />
              <ColorField label="Background colour" value={cfg.bg} onChange={(bg) => set({ bg })} disabled={cfg.transparentEnabled} testId="qr-bg" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-zinc-600"><Label className="text-xs">Size in article</Label><span data-testid="qr-size-value">{cfg.size}px</span></div>
              <Slider min={120} max={800} step={10} value={[cfg.size]} onValueChange={([size]) => set({ size })} data-testid="qr-size-slider" />
            </div>
            <div className="space-y-2">
              <OptionToggle label="Track scans (Clara Campaigns API)" checked={cfg.trackingEnabled} onChange={(v) => set({ trackingEnabled: v })} testId="qr-toggle-tracking">
                <QrTrackingPanel text={isArticle ? (cfg.articleTitle || 'the article') : cfg.text.trim()} isLink={isArticle || isUrl(cfg.text)} info={tracking?.tracking_enabled ? tracking : null} />
              </OptionToggle>
              <OptionToggle label="Transparent background" checked={cfg.transparentEnabled} onChange={(v) => set({ transparentEnabled: v })} testId="qr-toggle-transparent" />
              <OptionToggle label="Rounded dots" checked={cfg.roundedEnabled} onChange={(v) => set({ roundedEnabled: v })} testId="qr-toggle-rounded" />
              <OptionToggle label="Logo in the middle" checked={cfg.logoEnabled} onChange={(v) => set({ logoEnabled: v })} testId="qr-toggle-logo">
                <LogoPicker logoDataUrl={logoDataUrl} uploading={logoUploading} onPick={pickLogo} />
              </OptionToggle>
              <OptionToggle label="Caption below the code" checked={cfg.captionEnabled} onChange={(v) => set({ captionEnabled: v })} testId="qr-toggle-caption">
                <Input value={cfg.caption} onChange={(e) => set({ caption: e.target.value })} maxLength={40} placeholder="Scan mij" data-testid="qr-caption-input" />
              </OptionToggle>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex aspect-square items-center justify-center rounded-lg border border-zinc-200 bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-3" data-testid="qr-preview">
              {rcfg.text.trim() && preview
                ? <img src={preview} alt={isArticle ? `QR code: ${cfg.articleTitle}` : 'QR preview'} className="max-h-full max-w-full object-contain" data-testid="qr-preview-image" />
                : <span className="px-4 text-center text-xs text-zinc-400">Enter a link or text to see the preview</span>}
            </div>
            {cfg.trackingEnabled && (isArticle || isUrl(cfg.text)) && !cfg.trackingUrl && (
              <p className="text-[11px] leading-snug text-zinc-500" data-testid="qr-preview-tracking-note">
                Preview only — the final code points to the tracking link (created when you insert or download).
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" disabled={!canUse} onClick={downloadPng} data-testid="qr-download-png"><Download className="mr-1.5 h-3.5 w-3.5" />PNG</Button>
              <Button variant="outline" size="sm" disabled={!canUse} onClick={downloadSvg} data-testid="qr-download-svg"><Download className="mr-1.5 h-3.5 w-3.5" />SVG</Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} data-testid="qr-cancel-btn">Cancel</Button>
          <Button onClick={insert} disabled={!canUse || busy} className="bg-[#7380b6] hover:bg-[#5f6ba3]" data-testid="qr-insert-btn">
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{initialConfig ? 'Update QR code' : 'Insert QR code'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
