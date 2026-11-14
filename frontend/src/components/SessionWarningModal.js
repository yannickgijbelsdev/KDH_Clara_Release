/* eslint-disable */
import { useAuth } from '../context/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';
import { Button } from './ui/button';
import { Clock, LogOut } from 'lucide-react';

const SessionWarningModal = () => {
  const { showSessionWarning, sessionTimeLeft, logout, dismissSessionWarning } = useAuth();

  const formatTime = (seconds) => {
    if (!seconds || seconds <= 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog open={showSessionWarning} onOpenChange={dismissSessionWarning}>
      <DialogContent className="bg-zinc-100 border-zinc-200 sm:max-w-md" data-testid="session-warning-modal">
        <DialogHeader>
          <DialogTitle className="text-zinc-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#7380b6]" />
            Your session is about to expire
          </DialogTitle>
          <DialogDescription className="text-zinc-400">
            You will be logged out automatically in <span className="text-[#7380b6] font-bold" data-testid="session-warning-time">{formatTime(sessionTimeLeft)}</span>
            (after 60 minutes of inactivity or after a 12-hour workday).
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 text-center">
          <div className="w-24 h-24 rounded-full bg-[#7380b6]/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl font-bold text-[#7380b6]">{formatTime(sessionTimeLeft)}</span>
          </div>
          <p className="text-sm text-zinc-400">
            Click "I'm still here" to keep working.
          </p>
        </div>
        
        <DialogFooter className="flex gap-2 sm:gap-0">
          <Button
            variant="ghost"
            onClick={dismissSessionWarning}
            className="text-zinc-600"
            data-testid="session-warning-stay-btn"
          >
            I'm still here
          </Button>
          <Button
            onClick={() => logout()}
            className="bg-[#7380b6] hover:bg-[#5f6ca3]"
            data-testid="session-warning-logout-btn"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Log out now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SessionWarningModal;
