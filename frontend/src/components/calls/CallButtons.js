import { useContext } from 'react';
import { Phone, Video } from 'lucide-react';
import MainSiteContext from '../../context/MainSiteContext';
import { useTeamCall } from '../../lib/teamCalls';

/**
 * Audio and video call buttons for a chat thread. A private chat calls the
 * other person; a group or the team chat calls everyone in it (up to 7).
 */
export default function CallButtons({ thread, userId, siteMembers = [], small = false }) {
  const { startCall, call } = useTeamCall();
  const { mainSite } = useContext(MainSiteContext) || {};
  const mainSiteId = mainSite?.id || thread?.main_site_id;
  if (!thread || !startCall || !mainSiteId) return null;

  const fromThread = (thread.member_ids && thread.member_ids.length ? thread.member_ids : (thread.members || []).map((m) => m.id));
  const pool = thread.type === 'team' && !fromThread.length ? siteMembers.map((m) => m.id) : fromThread;
  const targets = pool.filter((id) => id && id !== userId).slice(0, 7);
  if (!targets.length) return null;

  const who = thread.type === 'private' ? 'Call' : `Call ${targets.length} ${targets.length === 1 ? 'person' : 'people'}`;
  const go = (video) => startCall({ userIds: targets, video, mainSiteId, threadId: thread.id });
  const size = small ? 'w-8 h-8' : 'w-9 h-9';
  const icon = small ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  const busy = !!call;

  return (
    <span className="flex items-center gap-0.5">
      <button type="button" onClick={() => go(false)} disabled={busy} title={`${who} (audio)`} aria-label={`${who} (audio)`}
        className={`${size} rounded-full flex items-center justify-center text-zinc-500 hover:text-[#5f6ca3] hover:bg-[#7380b6]/10 transition-colors disabled:opacity-40`}
        data-testid="chat-call-audio">
        <Phone className={icon} />
      </button>
      <button type="button" onClick={() => go(true)} disabled={busy} title={`${who} (video)`} aria-label={`${who} (video)`}
        className={`${size} rounded-full flex items-center justify-center text-zinc-500 hover:text-[#5f6ca3] hover:bg-[#7380b6]/10 transition-colors disabled:opacity-40`}
        data-testid="chat-call-video">
        <Video className={icon} />
      </button>
    </span>
  );
}
