import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Link2 } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Re-attach an already printed tracking link so the dialog edits that QR instead of creating a new one.
export const QrExistingLink = ({ onLinked }) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const link = async () => {
    setBusy(true);
    try {
      const { data } = await axios.get(`${API}/qr-codes/by-code/${encodeURIComponent(value.trim())}`);
      onLinked(data);
      toast.success('Existing tracking link linked — the QR code now matches the printed one');
      setOpen(false);
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Tracking link not found');
    } finally {
      setBusy(false);
    }
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-[11px] font-medium text-[#7380b6] hover:underline" data-testid="qr-existing-open">
        <Link2 className="h-3.5 w-3.5" />Already printed? Use an existing tracking link
      </button>
    );
  }
  return (
    <div className="space-y-1.5 rounded-md border border-zinc-200 p-2.5" data-testid="qr-existing-link">
      <p className="text-[11px] text-zinc-600">Paste the tracking link from the printed QR code (for example https://clr.koodh.com/api/q/abc123).</p>
      <div className="flex gap-2">
        <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://…/api/q/…" className="h-8 text-xs" data-testid="qr-existing-input" />
        <Button size="sm" onClick={link} disabled={busy || !value.trim()} className="h-8 bg-[#7380b6] hover:bg-[#5f6ba3]" data-testid="qr-existing-submit">Link</Button>
      </div>
    </div>
  );
};
