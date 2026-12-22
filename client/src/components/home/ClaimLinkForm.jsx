import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { cleanSlug, saveHeroSlug } from "../../utils/heroSlug";

/* "meeticulous.com/yourname" box used on a maroon ground (hero + closing band).
   Stashes the slug and goes to /become-a-host, which pre-fills it. An empty box
   still submits: the visitor picks the link during onboarding. */
export default function ClaimLinkForm({ id, cta }) {
  const [slug, setSlug] = useState("");
  const navigate = useNavigate();

  const claim = (e) => {
    e.preventDefault();
    saveHeroSlug(slug);
    navigate("/become-a-host", { state: { desiredUsername: slug } });
  };

  return (
    <form
      onSubmit={claim}
      className="flex w-full max-w-[36rem] flex-col gap-2 rounded-md bg-white p-1.5 text-left ring-2 ring-white/30 focus-within:ring-[3px] focus-within:ring-pink sm:flex-row sm:items-center"
    >
      <label htmlFor={id} className="flex min-w-0 flex-1 items-center px-3 py-2 text-base">
        <span className="flex-shrink-0 text-neutral-600">meeticulous.com/</span>
        <input
          id={id}
          value={slug}
          onChange={(e) => setSlug(cleanSlug(e.target.value))}
          placeholder="yourname"
          autoComplete="off"
          spellCheck={false}
          aria-label="Your booking link"
          className="min-w-0 flex-1 border-0 bg-transparent p-0 font-semibold text-primary caret-primary shadow-none outline-none focus:shadow-none focus-visible:outline-none placeholder:font-normal placeholder:text-neutral-600"
        />
      </label>
      <button type="submit" className="mt-btn flex-shrink-0 sm:!px-5">
        {cta}
      </button>
    </form>
  );
}
