import { useState } from "react";

/* Avatar with graceful initials fallback (CDN image may be unset). */
export function Avatar({ src, name, className = "h-11 w-11 rounded-[16px]" }) {
  const [err, setErr] = useState(false);
  if (err || !src) {
    return (
      <div className={`flex flex-shrink-0 items-center justify-center bg-primary/10 text-sm font-bold text-primary ${className}`}>
        {name?.charAt(0) || "★"}
      </div>
    );
  }
  return (
    <img
      src={src}
      onError={() => setErr(true)}
      alt={name}
      loading="lazy"
      className={`flex-shrink-0 object-cover ${className}`}
    />
  );
}
