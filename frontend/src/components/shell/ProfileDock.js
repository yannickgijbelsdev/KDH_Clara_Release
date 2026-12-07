/* eslint-disable */
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from '../ui/dropdown-menu';
import { getAvatarUrl } from '../../utils/avatar';

/*
 * Profile button that floats in the bottom-right corner. The menu content is
 * passed in by the layout so each workspace keeps its own actions.
 */
export default function ProfileDock({ user, badge = 0, children }) {
  const avatar = getAvatarUrl(user);
  const initials = (user?.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="fixed bottom-6 right-6 z-[60] clara-dock-in" data-testid="profile-dock">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={user?.name ? `Profile: ${user.name}` : 'Profile'}
            className="relative w-14 h-14 rounded-full border-4 border-white bg-slate-900 text-white text-[15px] font-semibold flex items-center justify-center shadow-[0_18px_40px_rgba(15,23,42,0.22)] transition-transform hover:scale-105 active:scale-95 clara-dock-avatar"
            data-testid="user-menu-trigger"
          >
            {avatar ? (
              <img src={avatar} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              initials
            )}
            {badge > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#7380b6] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white clara-rail-badge">
                {badge > 9 ? '9+' : badge}
              </span>
            ) : (
              <span className="absolute right-[-3px] bottom-[-3px] w-3 h-3 rounded-full bg-emerald-500 ring-[3px] ring-white clara-rail-badge" />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" sideOffset={12} className="w-60 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-lg">
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
