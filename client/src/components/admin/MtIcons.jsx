// client/src/components/admin/MtIcons.jsx
// Our own icons as components, for screens that write <Pencil size={14} />.
// Same drawings as IC in icons.js; this only gives them component names.
import Ic from './Ic';
import { IC } from './icons';

const mt = (key) => {
  const Icon = ({ size = 18, className, strokeWidth }) => <Ic d={IC[key]} size={size} className={className} strokeWidth={strokeWidth} />;
  Icon.displayName = `MtIcon(${key})`;
  return Icon;
};

export const Activity = mt('activity');
export const ArrowLeft = mt('arrowL');
export const ArrowRight = mt('arrow');
export const Bell = mt('bell');
export const BellOff = mt('bellOff');
export const BellRing = mt('bell');
export const Bot = mt('bot');
export const Briefcase = mt('briefcase');
export const CalendarClock = mt('calendar');
export const Check = mt('check');
export const CheckCircle2 = mt('checkCircle');
export const ChevronDown = mt('chevD');
export const Clock = mt('clock');
export const ExternalLink = mt('external');
export const FileText = mt('file');
export const Flame = mt('flame');
export const GitMerge = mt('merge');
export const Globe = mt('globe');
export const IndianRupee = mt('rupee');
export const Mail = mt('mail');
export const MapPin = mt('mapPin');
export const MessageCircle = mt('chat');
export const Pencil = mt('pencil');
export const Phone = mt('call');
export const Plus = mt('plus');
export const Search = mt('search');
export const StickyNote = mt('note');
export const Tag = mt('tag');
export const Trash2 = mt('trash');
export const TrendingUp = mt('trendUp');
export const User = mt('user');
export const X = mt('x');
export const Zap = mt('zap');
