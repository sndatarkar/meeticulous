import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  getMyMembership, saveMembership, publishMembership,
  updateMembershipTier, deleteMembershipTier, getHostMembers,
} from "../services/api";
import { useFeature } from "../context/FeatureContext";
import Dialog from "../components/community/Dialog";
import BackButton from "../components/common/BackButton";
import { Plus, Trash2, Lock, Users, Check, Pencil, Settings, X, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import {
  PageHeader, Card, Button, FormField, Input, Textarea,
  Badge, StatusBadge, EmptyState, ErrorState, ConfirmSheet,
  FieldStyle,
} from "../components/dashboard/ui";
import useFeatureFlags from "../hooks/useFeatureFlags";
import useFormDraft from "../hooks/useFormDraft";
import {
  KeptPage, KeptHeader, KeptBand, CardSwitch, KeptEmpty,
  KeptError, KeptSkeleton, KeptCard, PinnedAction, pinnedBtn, primaryBtn, quietBtn, DraftNotice, IconAction,
} from "./catalog/KeptKit";
import { MAX_TIERS, MAX_PAID_TIERS, tierSlots } from "./catalog/TierEditor";
import { formatInr } from "../utils/membershipPricing";

import { passStyleFor, DEFAULT_FAMILY } from "../utils/passStyles";
import { FamilyPicker } from "../components/membership/PassStylePicker";
import PassArt from "../components/membership/PassArt";
import "../styles/pass-tokens.css";

const EMPTY_PROGRAM = { name: "", blurb: "", cover_url: "", tagline: "", faqs: [] };

// Tiers are added and edited on their own routes (catalog/TierEditor).
const ADD_TIER = "/dashboard/memberships/tier/add-new";
const TIER_LIMIT = `Tier limit reached · 1 free and ${MAX_PAID_TIERS} paid tiers`;
const editTierPath = (t) => `/dashboard/memberships/tier/edit/${t.id}`;

// After Go live / Move to draft succeeds, further publish clicks are ignored this
// long: a double-click used to land its 2nd click on the flipped button and undo
// the change (prod log 2026-11-27: live → draft → live, 2s apart, all 200).
export const PUBLISH_COOLDOWN_MS = 1000;

/** "just now" / "2 min ago" / "1 h ago" for the inline Saved note. */
const savedAgo = (at) => {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export default function Memberships() {
  const on = useFeature("community_memberships");
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
  const [styleLock, setStyleLock] = useState(null); // what the server says is locked
  const [tierLimits, setTierLimits] = useState({ maxTiers: MAX_TIERS, maxPaidTiers: MAX_PAID_TIERS });
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState(EMPTY_PROGRAM);
  const [base, setBase] = useState(EMPTY_PROGRAM); // the form as last loaded or saved
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const publishLock = useRef(false); // sync guard: state updates too late for a double-click
  const cooldownUntil = useRef(0);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [savedAt, setSavedAt] = useState(null); // inline "Saved ✓" until the next edit
  const [cardError, setCardError] = useState(""); // inline save/publish error on the card
  const [, tick] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [memberError, setMemberError] = useState(false);
  const [members, setMembers] = useState(null);
  const [fetched, setFetched] = useState(false); // first load finished (Kept skeleton)
  const loaded = useRef(false);
  const draft = useFormDraft({ name: "membership", base, value: form, restore: setForm, ready: fetched && !loadError });
  // Kept look (dashboard_v2). Same state and handlers; only the shell differs.
  const { flags } = useFeatureFlags();
  const kept = !!flags?.dashboard_v2;

  const fetchMembers = async () => {
    setMemberError(false);
    try {
      const { data } = await getHostMembers();
      setMembers(data);
    } catch {
      setMemberError(true);
    }
  };

  const fetchProgram = async () => {
    setLoadError(false);
    try {
      const { data } = await getMyMembership();
      setProgram(data.program || null);
      // A reload that could not read the lock keeps the last one read.
      setStyleLock((known) => data.style_lock || known);
      if (Number(data.max_tiers) > 0) {
        setTierLimits({
          maxTiers: Number(data.max_tiers),
          maxPaidTiers: Number(data.max_paid_tiers) || Math.max(1, Number(data.max_tiers) - 1),
        });
      }
      if (data.program) {
        // First load only: turning a tier on or off reloads the program, and used to
        // wipe a name or blurb that was typed but not saved yet.
        if (!loaded.current) {
          const opened = { name: data.program.name, blurb: data.program.blurb || "", cover_url: data.program.cover_url || "", tagline: data.program.tagline || "", faqs: data.program.faqs || [] };
          setForm(opened);
          setBase(opened);
        }
        fetchMembers();
      }
      loaded.current = true;
    } catch { setLoadError(true); }
    finally { setFetched(true); }
  };
  useEffect(() => { if (on) fetchProgram(); }, [on]);
  // Keep the "Saved … ago" note honest while it is on screen.
  useEffect(() => {
    if (!savedAt) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, [savedAt]);

  if (!on && kept) return (
    <KeptPage pinned={false}>
      <KeptHeader title="Memberships" sub="A monthly fee for ongoing access." />
      <KeptEmpty icon={Lock} title="Memberships are coming soon"
        sub="Turn your attention into recurring revenue with free and paid membership tiers." />
    </KeptPage>
  );
  if (!on) return (
    <div className="mx-auto max-w-2xl p-4">
      <BackButton />
      <EmptyState icon={Lock} title="Memberships are coming soon"
        description="Turn your attention into recurring revenue with free and paid membership tiers." />
    </div>
  );

  const tiers = program?.tiers || [];
  const liveTiers = tiers.filter((t) => t.status === "live").length;
  const slots = tierSlots(tiers, tierLimits);
  const tierLimitText = `Tier limit reached · 1 free and ${tierLimits.maxPaidTiers} paid tiers`;
  const canAddTier = !!program && (slots.paid || slots.free);
  const openAddTier = () => navigate(ADD_TIER);
  const openEditTier = (t) => navigate(editTierPath(t));

  // The pass style is in the form only once the host picks one. A lock that could
  // not be read counts as locked, and a locked style is never sent.
  const savedFamily = program?.pass_family || DEFAULT_FAMILY;
  const familyLocked = !!program && styleLock?.family !== false;
  const family = (!familyLocked && form.pass_family) || savedFamily;
  const dropPickedFamily = () => setForm(({ pass_family, ...rest }) => rest); // eslint-disable-line no-unused-vars
  // Back on the saved style is no change at all, so no draft is kept for it.
  const pickFamily = (id) => {
    if (id !== savedFamily) { editForm({ pass_family: id }); return; }
    dropPickedFamily(); setSavedAt(null); setCardError("");
  };

  const setFaq = (i, patch) => editForm({ faqs: form.faqs.map((f, n) => (n === i ? { ...f, ...patch } : f)) });
  const editForm = (patch) => { setForm((f) => ({ ...f, ...patch })); setSavedAt(null); setCardError(""); };

  const saveProgram = async () => {
    if (!form.name.trim()) { setCardError("Give your membership a name."); return; }
    setSaving(true);
    setCardError("");
    try {
      // A question left blank on both lines was never written.
      const faqs = (form.faqs || []).filter((f) => f.question.trim() || f.answer.trim());
      const { pass_family, ...rest } = form; // eslint-disable-line no-unused-vars
      const { data } = await saveMembership({ ...rest, faqs, ...(family !== savedFamily && { pass_family: family }) });
      if (!program) {
        setEditorOpen(true);
        fetchMembers();
      }
      setProgram(data.program);
      setBase(rest); // the saved style now lives on the program, not in the form
      dropPickedFamily();
      setSavedAt(Date.now());
      toast.success("Saved");
    } catch (e) {
      const msg = e?.response?.data?.message || "Save failed. Try again.";
      setCardError(msg);
      toast.error(msg);
      // Someone joined while the form was open: put the saved style back and show the lock.
      if (e?.response?.data?.style_locked) {
        dropPickedFamily();
        setStyleLock((known) => ({ tiers: [], ...known, family: true })); // holds if the reload fails
        await fetchProgram();
      }
    } finally { setSaving(false); }
  };

  // One publish call at a time, and none for PUBLISH_COOLDOWN_MS after one lands.
  // The ref guards synchronously — a double-click fires both clicks before React
  // re-renders the button as disabled.
  const setPublished = async (goLive) => {
    if (publishLock.current || Date.now() < cooldownUntil.current) return;
    publishLock.current = true;
    setPublishing(true);
    setCardError("");
    try {
      const { data } = await publishMembership(goLive);
      setProgram((p) => ({ ...p, status: data.program.status }));
      cooldownUntil.current = Date.now() + PUBLISH_COOLDOWN_MS;
      toast.success(goLive ? "Membership is live" : "Moved to draft");
    } catch (e) {
      const msg = e?.response?.data?.message || "Could not update. Try again.";
      setCardError(msg);
      toast.error(msg);
    } finally {
      publishLock.current = false;
      setPublishing(false);
    }
  };
  const togglePublish = () => setPublished(program?.status !== "live"); // legacy look
  // Moving to draft closes the door on new members, so it is confirmed first.
  const askMoveToDraft = () => { if (Date.now() >= cooldownUntil.current) setConfirmDraft(true); };

  const toggleTierLive = async (t) => {
    try { await updateMembershipTier(t.id, { status: t.status === "live" ? "draft" : "live" }); await fetchProgram(); }
    catch (e) { toast.error(e?.response?.data?.message || "Could not update tier"); }
  };

  const removeTier = async () => {
    try { await deleteMembershipTier(confirmDelete.id); setConfirmDelete(null); await fetchProgram(); }
    catch (e) { setConfirmDelete(null); toast.error(e?.response?.data?.message || "Could not delete"); }
  };

  if (kept) {
    const isLive = program?.status === "live";
    const active = members?.member_count;
    const programFields = (
      <>
        {/* Live is a status, not a button: the reversing action never sits
            where Go live was (a double-click used to undo going live). */}
        {program && isLive && (
          <div className="-mt-1 mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-md)] bg-pink-50 px-4 py-3">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-maroon" />
            <p className="mb-0 mr-auto text-sm font-semibold text-maroon">Live · members can join</p>
            <button type="button" onClick={askMoveToDraft} disabled={publishing}
              className="h-10 rounded-[var(--btn-radius)] px-2 text-sm font-semibold text-muted underline-offset-2 hover:text-maroon hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose disabled:opacity-50">
              Move to draft
            </button>
          </div>
        )}
        <DraftNotice draft={draft} />
        <FieldStyle.Provider value="filled">
          <div className="space-y-1">
            <FormField label="Program name">
              <Input value={form.name} onChange={(e) => editForm({ name: e.target.value })} placeholder="e.g. Inner Circle" />
            </FormField>
            <FormField label="Short description">
              <Textarea placeholder="What do members get?" value={form.blurb} onChange={(e) => editForm({ blurb: e.target.value })} rows={2} />
            </FormField>
            <div className="pt-3">
              <FamilyPicker value={family} locked={familyLocked} unread={!styleLock} onChange={pickFamily} />
            </div>
            {program && "tagline" in program && <>{/* v3.273 */}
            <div className="mt-4" />
            <FormField label="Tagline" htmlFor="program-tagline" hint="One line under the name on your membership page.">
              <Input id="program-tagline" maxLength={160} value={form.tagline || ""} onChange={(e) => editForm({ tagline: e.target.value })} placeholder="e.g. A community for curious minds." />
            </FormField>
            <fieldset className="m-0 mt-4 border-0 p-0">
              <legend className="mb-2 text-sm font-semibold text-ink">Questions and answers</legend>
              {(form.faqs || []).map((f, i) => (
                <div key={i} className="mb-3 flex flex-col gap-2">
                  <div className="flex items-center gap-1">
                    <Input aria-label={`Question ${i + 1}`} maxLength={200} placeholder="e.g. Who is this for?" value={f.question} onChange={(e) => setFaq(i, { question: e.target.value })} />
                    <IconAction icon={X} label={`Remove question ${i + 1}`} onClick={() => editForm({ faqs: form.faqs.filter((_, n) => n !== i) })} />
                  </div>
                  <Textarea aria-label={`Answer ${i + 1}`} maxLength={1000} rows={2} value={f.answer} onChange={(e) => setFaq(i, { answer: e.target.value })} />
                </div>
              ))}
              {(form.faqs || []).length < 12 && (
                <button type="button" onClick={() => editForm({ faqs: [...(form.faqs || []), { question: "", answer: "" }] })} className={quietBtn}><Plus size={16} aria-hidden="true" /> Add a question</button>
              )}
            </fieldset>
            </>}
          </div>
        </FieldStyle.Provider>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={saveProgram} disabled={saving} className={primaryBtn}>{saving ? "Saving…" : program ? "Save program" : "Create program"}</button>
          {program && !isLive && (
            <button type="button" onClick={() => setPublished(true)} disabled={publishing} className={quietBtn}>{publishing ? "Going live…" : "Go live"}</button>
          )}
          {savedAt && (
            <span role="status" className="inline-flex items-center gap-1 text-sm font-semibold text-muted">
              <Check className="h-4 w-4 text-maroon" strokeWidth={2} /> Saved {savedAgo(savedAt)}
            </span>
          )}
        </div>
        {cardError && <p role="alert" className="mb-0 mt-3 text-sm font-semibold text-error-fg">{cardError}</p>}
        {program && !isLive && liveTiers === 0 && (
          <p className="mb-0 mt-3 text-sm text-muted">Turn on at least one tier, then go live.</p>
        )}
      </>
    );
    return (
      <KeptPage pinned={!!program}>
        <KeptHeader title="Memberships"
          sub={!fetched ? "Loading your membership…" : program ? `${program.name} · ${isLive ? "live" : "draft"}` : `Create up to ${tierLimits.maxPaidTiers} paid tiers and 1 free tier.`}
          action={program ? <AddTierAction disabled={!canAddTier} limitText={tierLimitText} onClick={openAddTier} /> : null} />

        {!fetched ? <KeptSkeleton rows={2} /> : loadError && !program ? (
          <KeptError what="membership details" onRetry={fetchProgram} />
        ) : (
          <>
            {/* A tier's own switch reads "Live" while the program is still a draft, so hosts
                thought they were public (2026-12-23). Hidden while the editor, which has
                its own Go live, is open. */}
            {program && !isLive && liveTiers > 0 && !editorOpen && (
              <section aria-label="Membership status" className="flex flex-col gap-4 rounded-2xl bg-white p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-marigold text-ink"><EyeOff className="h-5 w-5" strokeWidth={2} /></span>
                  <div className="min-w-0">
                    <h2 className="mb-0 font-display text-lg font-bold text-ink">Your membership isn't live yet</h2>
                    <p className="mb-0 mt-1 text-sm text-muted">{liveTiers === 1 ? "Your tier is" : "Your tiers are"} ready, but nobody can see or join until you go live.</p>
                  </div>
                </div>
                <button type="button" onClick={() => setPublished(true)} disabled={publishing} className={`${primaryBtn} w-full shrink-0 sm:w-auto`}>{publishing ? "Going live…" : "Go live"}</button>
              </section>
            )}
            {program && (
              <KeptBand
                eyebrow="Overview"
                mascot="pal"
                title={active == null || memberError
                  ? program.name
                  : `${active.toLocaleString("en-IN")} active ${active === 1 ? "member" : "members"}`}
                sub={[
                  !memberError && members?.mrr != null && `${formatInr(members.mrr)} monthly recurring revenue`,
                  !memberError && members?.ending_mrr > 0 && `${formatInr(members.ending_mrr)} ending`,
                  `${liveTiers} ${isLive ? "live" : "enabled"} ${liveTiers === 1 ? "tier" : "tiers"}`,
                ].filter(Boolean).join(" · ")}
                action={{ label: "Manage program", icon: <Settings size={16} />, onClick: () => setEditorOpen(true), hasPopup: "dialog" }}
              />
            )}

            {!program ? (
              <KeptCard title="Start your program" sub="Give your membership a name, then add tiers.">
                {programFields}
              </KeptCard>
            ) : editorOpen && !confirmDraft && createPortal(
              <div className="dash contents [&_.mt-dialog__title]:text-xl [&_.mt-dialog]:p-5 sm:[&_.mt-dialog]:p-8">
                <Dialog title="Manage program" onClose={() => setEditorOpen(false)}>
                  <div className="max-h-[65dvh] overflow-y-auto px-1">
                    {programFields}
                  </div>
                </Dialog>
              </div>,
              document.body
            )}
            <ConfirmSheet open={confirmDraft} danger title="Move to draft?"
                message="Members can't join while it's in draft. You can go live again any time."
                confirmLabel="Move to draft" onConfirm={async () => { await setPublished(false); setConfirmDraft(false); }}
                onClose={() => setConfirmDraft(false)} />


            {program && (
              tiers.length === 0 ? (
                <KeptEmpty icon={Users} title="No tiers yet" sub="Add a free or paid tier to give members something to join."
                  action={<button type="button" onClick={openAddTier} className={primaryBtn}><Plus className="h-4 w-4" strokeWidth={2} /> Add a tier</button>} />
              ) : (
                <section aria-label="Tiers" className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="mb-0 font-display text-xl font-bold text-ink">Membership tiers</h2>
                    <span className="text-sm text-muted">{tiers.length} of {tierLimits.maxTiers} tiers</span>
                  </div>
                  <ul aria-label="Your tiers" className={`grid grid-cols-1 gap-4 ${tiers.length === 4 ? "sm:grid-cols-2" : "lg:grid-cols-3"}`}>
                    {tiers.map(t => (
                      <TierCard key={t.id} tier={t} family={program.pass_family}
                        onEdit={() => openEditTier(t)} onToggle={() => toggleTierLive(t)} />
                    ))}
                  </ul>
                </section>
              )
            )}

            {program && (memberError ? (
              <KeptError what="member details" onRetry={fetchMembers} />
            ) : !members ? <KeptSkeleton rows={2} /> : (
              <KeptCard title="Members">
                {members.members?.length ? (
                  <ul className="divide-y divide-neutral-200">
                    {members.members.map(m => (
                      <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                        <span className="flex min-w-0 items-center gap-3">
                          <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blush text-sm font-semibold text-maroon">
                            {m.member.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{m.member.name}</span>
                        </span>
                        <span className="col-start-1 row-start-2 truncate pl-12 text-sm font-medium text-muted sm:col-auto sm:row-auto sm:pl-0">{m.tier?.name || "—"}</span>
                        <span className="col-start-2 row-start-2 text-right text-xs text-muted sm:col-auto sm:row-auto sm:text-left">
                          {m.started_at && <time dateTime={m.started_at}>Joined {new Date(m.started_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>}
                        </span>
                        <span className="col-start-2 row-start-1 justify-self-end sm:col-auto sm:row-auto"><StatusBadge status={m.status} /></span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-0 text-sm text-muted">Members will appear here when they join.</p>
                )}
              </KeptCard>
            ))}
          </>
        )}

        <PinnedAction show={!!program}>
          <AddTierAction mobile disabled={!canAddTier} limitText={tierLimitText} onClick={openAddTier} />
        </PinnedAction>
      </KeptPage>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-4 space-y-4">
      <BackButton />
      <PageHeader title="Memberships" subtitle={`Run one program: up to ${tierLimits.maxPaidTiers} paid tiers and 1 free.`} />

      {loadError && <ErrorState onRetry={fetchProgram} />}

      <Card className="space-y-3">
        <FormField label="Program name">
          <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Inner Circle" />
        </FormField>
        <FormField label="Blurb" hint="What members get, in a sentence.">
          <Textarea value={form.blurb} onChange={(e) => setForm((f) => ({ ...f, blurb: e.target.value }))} rows={2} />
        </FormField>
        <div className="flex items-center justify-between gap-2">
          <Button onClick={saveProgram} disabled={saving}>{program ? "Save program" : "Create program"}</Button>
          {program && (
            <div className="flex items-center gap-2">
              <StatusBadge status={program.status} />
              <Button variant="secondary" onClick={togglePublish} disabled={publishing}>
                {program.status === "live" ? "Unpublish" : "Publish"}
              </Button>
            </div>
          )}
        </div>
        {program && program.status !== "live" && liveTiers === 0 && (
          <p className="text-sm text-ink/60">Publish at least one tier, then go live.</p>
        )}
      </Card>

      {program && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Tiers <span className="text-ink/50 text-sm">({tiers.length}/{tierLimits.maxTiers})</span></h3>
            <Button variant="secondary" disabled={!canAddTier} aria-describedby={!canAddTier ? "tier-limit" : undefined} onClick={openAddTier}><Plus size={16} /> Add tier</Button>
          </div>
          {!canAddTier && <p id="tier-limit" className="text-sm text-muted">{tierLimitText}</p>}

          {tiers.length === 0 && (
            <EmptyState icon={Users} title="No tiers yet" description="Add a free or paid tier to give members something to join." />
          )}

          {tiers.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-lg border border-ink/10 p-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{t.name}</span>
                  <Badge>{t.type === "free" ? "Free" : `${formatInr(t.price_inr)}/mo`}</Badge>
                  <StatusBadge status={t.status} />
                </div>
                {Array.isArray(t.perks) && t.perks.length > 0 && (
                  <ul className="mt-1 text-sm text-ink/60 list-disc pl-4">{t.perks.map((p, i) => <li key={i}>{p}</li>)}</ul>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => toggleTierLive(t)}>{t.status === "live" ? "Unpublish" : "Publish"}</Button>
                <Button variant="ghost" onClick={() => openEditTier(t)}>Edit</Button>
                <button onClick={() => setConfirmDelete(t)} className="text-ink/40 hover:text-maroon" aria-label="Delete tier"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {program && members && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Members</h3>
            <div className="text-right text-sm">
              <div className="font-semibold text-maroon">{members.member_count || 0} active</div>
              {members.mrr > 0 && <div className="text-ink/60">{formatInr(members.mrr)}/mo</div>}
            </div>
          </div>
          {(!members.members || members.members.length === 0) ? (
            <p className="text-sm text-ink/60">No members yet.</p>
          ) : (
            <ul className="divide-y divide-ink/5">
              {members.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-2">
                  <span className="text-sm">{m.member.name}</span>
                  <span className="flex items-center gap-2">
                    {m.tier && <Badge>{m.tier.name}</Badge>}
                    <StatusBadge status={m.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <ConfirmSheet open={!!confirmDelete} danger title="Delete tier?"
        message={confirmDelete ? `"${confirmDelete.name}" will be removed.` : ""}
        confirmLabel="Delete" onConfirm={removeTier} onClose={() => setConfirmDelete(null)} />
    </div>
  );
}

function AddTierAction({ mobile = false, disabled, limitText = TIER_LIMIT, onClick }) {
  const id = mobile ? "tier-limit-mobile" : "tier-limit-desktop";
  return (
    <span className={mobile ? "flex w-full flex-col-reverse gap-1 text-center" : "flex flex-col items-end gap-1"}>
      <button type="button" disabled={disabled} aria-describedby={disabled ? id : undefined}
        onClick={onClick} className={`${mobile ? pinnedBtn + " w-full !flex-none" : primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}>
        <Plus size={16} aria-hidden="true" /> Add tier
      </button>
      {disabled && <span id={id} className="text-sm text-muted">{limitText}</span>}
    </span>
  );
}

function TierCard({ tier, family, onEdit, onToggle }) {
  const key = passStyleFor(family, tier.pass_colourway, tier.position || 0);
  const [style, colourway] = key.split("-");
  const live = tier.status === "live";
  // A tier with benefits lists them here too, saying which are still coming.
  const perks = tier.benefits?.length
    ? tier.benefits.map((b) => (b.status === "active" ? b.text : `${b.text} (coming)`))
    : Array.isArray(tier.perks) ? tier.perks : [];
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] bg-white">
      <button type="button" onClick={onEdit} aria-label={`Edit ${tier.name}`}
        className="flex w-full flex-1 flex-col text-left hover:bg-pink-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-maroon">
        <span data-pass={key} className="relative isolate block h-24 w-full overflow-hidden bg-[var(--pass-bg)] [&>svg]:absolute [&>svg]:inset-0 [&>svg]:z-0 [&>svg]:h-full [&>svg]:w-full">
          <PassArt family={style} colourway={colourway} />
          {style === "mascot" && <img alt="" src={`/about/mascot-${colourway}.png`} className="absolute bottom-0 right-4 h-20" />}
          <span className="absolute left-4 top-4 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-ink">
            {tier.type === "free" ? "Free tier" : "Paid tier"}
          </span>
        </span>
        <span className="flex w-full min-w-0 flex-col gap-2 p-5 [overflow-wrap:anywhere]">
          <span className="font-display text-xl font-bold text-ink">{tier.name}</span>
          <span className="text-sm font-semibold text-maroon">
            {tier.type === "free" ? "Free" : `${formatInr(tier.price_inr)}/mo`}
            {tier.type !== "free" && Number(tier.price_inr_yearly) > 0 && ` · ${formatInr(tier.price_inr_yearly)}/yr`}
          </span>
          {tier.description && <span className="line-clamp-2 text-sm text-muted">{tier.description}</span>}
          {perks.slice(0, 3).map((perk, i) => (
            <span key={i} className="flex gap-2 text-sm text-ink">
              <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-maroon" />{perk}
            </span>
          ))}
          {perks.length > 3 && <span className="text-sm text-muted">+{perks.length - 3} more perks</span>}
        </span>
      </button>
      <div className="mx-4 flex items-center justify-between border-t border-neutral-200 py-2">
        <CardSwitch checked={live} onChange={onToggle} word={live ? "Live" : tier.status === "archived" ? "Archived" : "Draft"}
          label={`${live ? "Move" : "Publish"} ${tier.name}${live ? " to draft" : ""}`} />
        <button type="button" className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-maroon hover:bg-blush" onClick={onEdit}>
          <Pencil size={16} /> Edit
        </button>
      </div>
    </li>
  );
}
