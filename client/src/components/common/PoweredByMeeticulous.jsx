import { Link } from "react-router-dom";

export default function PoweredByMeeticulous() {
  return (
    <div className="mt-10 flex justify-center sm:mt-14">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-muted hover:text-ink hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span>Powered by</span>
        <img
          src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg"
          alt="Meeticulous"
          className="h-5 w-auto"
          loading="lazy"
        />
      </Link>
    </div>
  );
}
