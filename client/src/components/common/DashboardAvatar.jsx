import { useState } from 'react';

export default function DashboardAvatar({ user, className, guest = false }) {
  const [failed, setFailed] = useState(null);
  const photo = user?.profile_image;
  const initial = (user?.name?.trim() || user?.username || user?.email || (guest ? 'G' : 'H'))[0].toUpperCase();
  return photo && failed !== photo ? (
    <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(photo)}
      className={className + ' shrink-0 object-cover'} />
  ) : (
    <span aria-hidden="true" className={className + ' grid shrink-0 place-items-center text-sm font-bold ' +
      (guest ? 'bg-blush text-maroon' : 'bg-maroon text-white')}>{initial}</span>
  );
}
