// Reviews and ratings — bidirectional (guest <-> host).
// Either party can review the other once a booking is completed. A single
// `review_submission` feature flag gates submission in both directions.
const { supabaseAdmin } = require("../config/supabase");
const { safeError } = require('../utils/httpError');
const { inAppNotify } = require("../utils/inAppNotify");
const { reviewsOff, refuseReview } = require("../services/hostReviews");

// Ceiling for review lists. count/avg are computed over the returned rows, so
// these endpoints cap only (no offset paging) — capping the window would skew
// the average. No account is anywhere near this; it's a pathological-case guard.
const REVIEW_LIST_MAX = 500;

const DIRECTIONS = ["guest_to_host", "host_to_guest"];

// POST /api/reviews — submit a review for a completed booking or a verified purchase
const createReview = async (req, res) => {
  try {
    const { booking_id, product_purchase_id, course_purchase_id, rating, comment } = req.body;
    const direction = req.body.direction || "guest_to_host";
    if ([booking_id, product_purchase_id, course_purchase_id].filter(Boolean).length !== 1 || !rating)
      return res.status(400).json({ message: "Provide one booking or purchase and a rating" });
    // Strict integer 1–5. The old `rating < 1 || rating > 5` let a non-numeric
    // value (NaN → both comparisons false) or a fractional one through, which
    // then poisons the reduce()-computed host average.
    if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5)
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5" });
    if (!DIRECTIONS.includes(direction))
      return res.status(400).json({ message: "Invalid review direction" });

    if (product_purchase_id || course_purchase_id) {
      if (direction !== "guest_to_host") return res.status(400).json({ message: "Buyer reviews only" });
      return await savePurchaseReview(req, res, course_purchase_id ? "course" : "product",
        course_purchase_id || product_purchase_id, false);
    }

    const { data: booking, error: bErr } = await supabaseAdmin
      .from("bookings")
      .select("id, guest_id, host_id, status, service_id")
      .eq("id", booking_id)
      .single();

    if (bErr || !booking) return res.status(404).json({ message: "Booking not found" });
    if (booking.status !== "completed")
      return res.status(400).json({ message: "You can only review a completed booking" });

    // Authorize by direction and resolve who is being reviewed (the subject).
    let subjectId;
    if (direction === "guest_to_host") {
      if (req.user.id !== booking.guest_id)
        return res.status(403).json({ message: "Only the guest can review the host for this booking" });
      if (await refuseReview(res, booking.host_id)) return; // the host can still review the guest
      subjectId = booking.host_id;
    } else {
      if (req.user.id !== booking.host_id)
        return res.status(403).json({ message: "Only the host can review the guest for this booking" });
      if (!booking.guest_id)
        return res.status(400).json({ message: "This guest booked without an account and can't be reviewed" });
      subjectId = booking.guest_id;
    }

    // One review per author per booking.
    const { data: existing } = await supabaseAdmin
      .from("reviews")
      .select("id")
      .eq("booking_id", booking_id)
      .eq("reviewer_id", req.user.id)
      .maybeSingle();
    if (existing) return res.status(400).json({ message: "You have already reviewed this booking" });

    const { data: review, error } = await supabaseAdmin
      .from("reviews")
      .insert({
        booking_id,
        reviewer_id: req.user.id,
        host_id: booking.host_id,   // always the booking's host (used by host-profile queries)
        service_id: booking.service_id, // ties the review to the booked service (service-page rating)
        subject_id: subjectId,
        direction,
        rating,
        comment,
      })
      .select()
      .single();

    if (error) return safeError(res, error);

    // Badge evaluation only matters when the host is the one being reviewed.
    if (direction === "guest_to_host") {
      require("../services/badgeEngine")
        .evaluate({ vendorIds: [booking.host_id] })
        .catch((e) => console.error("Badge evaluation error:", e.message));
    }

    // In-app: notify the review subject.
    const subjectIsHost = direction === "guest_to_host";
    inAppNotify({
      userId: subjectId,
      role: subjectIsHost ? "host" : "guest",
      type: "REVIEW_RECEIVED",
      title: "New review received",
      body: `${rating}★`,
      // Host has no reviews page; land them on Clients. Guest keeps /user/reviews.
      link: subjectIsHost ? "/dashboard/clients" : "/user/reviews",
    });

    res.status(201).json(review);
  } catch (error) {
    safeError(res, error);
  }
};

// PUT /api/reviews/booking/:id — author updates THEIR review for a booking.
const updateReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    if (rating != null && (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5))
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5" });

    const { data: existing } = await supabaseAdmin
      .from("reviews")
      .select("id, reviewer_id, host_id, direction")
      .eq("booking_id", req.params.id)
      .eq("reviewer_id", req.user.id)
      .maybeSingle();
    if (!existing) return res.status(404).json({ message: "No review to edit" });

    const patch = {};
    if (rating != null) patch.rating = rating;
    if (comment !== undefined) patch.comment = comment;

    const { data: review, error } = await supabaseAdmin
      .from("reviews").update(patch).eq("id", existing.id).select().single();
    if (error) return safeError(res, error);

    if (existing.direction === "guest_to_host") {
      require("../services/badgeEngine")
        .evaluate({ vendorIds: [existing.host_id] })
        .catch((e) => console.error("Badge evaluation error:", e.message));
    }
    res.json(review);
  } catch (error) { safeError(res, error); }
};

// GET /api/reviews/received — reviews the current user has RECEIVED (any direction)
const getReceivedReviews = async (req, res) => {
  try {
    let q = supabaseAdmin
      .from("reviews")
      .select("id, rating, comment, created_at, direction, profiles!reviews_reviewer_id_fkey(name, profile_image), bookings(services(title))")
      .eq("subject_id", req.user.id)
      .neq("status", "hidden");   // admin-hidden reviews are excluded from public reads
    const dir = req.query.direction;
    if (dir === "guest_to_host" || dir === "host_to_guest") q = q.eq("direction", dir);
    const { data: reviews, error } = await q
      .limit(REVIEW_LIST_MAX)
      .order("created_at", { ascending: false });

    if (error) return safeError(res, error);

    const count = reviews?.length || 0;
    const avg = count > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
      : 0;

    res.json({ reviews: reviews || [], count, avg });
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/reviews/:username — public; reviews ABOUT a host (guest -> host only)
const getHostReviews = async (req, res) => {
  try {
    const { data: host } = await supabaseAdmin
      .from("profiles")
      .select("id, name")
      .eq("username", req.params.username)
      .single();

    if (!host) return res.status(404).json({ message: "Host not found" });

    const paged = req.query?.page !== undefined;
    const page = Number(req.query?.page ?? 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 1000000) {
      return res.status(400).json({ message: "Invalid page" });
    }
    if (await reviewsOff({ id: host.id })) {
      return res.json({ reviews: [], reviews_off: true, ...(paged ? { name: host.name, hasMore: false } : { count: 0, avg: 0 }) });
    }
    const query = fields => supabaseAdmin
      .from("reviews")
      .select("id, rating, comment, created_at, profiles!reviews_reviewer_id_fkey(name, profile_image)" + fields)
      .eq("host_id", host.id)
      .eq("direction", "guest_to_host")
      .neq("status", "hidden")   // admin-hidden reviews are excluded from public reads
      .order("created_at", { ascending: false });
    const start = page * REVIEW_LIST_MAX;
    const read = fields => query(fields).order("id").range(start, start + REVIEW_LIST_MAX);
    let result = paged ? await read(", product_id, course_id") : await query("").limit(REVIEW_LIST_MAX);
    if (paged && schemaMissing(result.error)) result = await read(", product_id");
    const { data: reviews, error } = result;

    if (error) return safeError(res, error);

    if (paged) {
      return res.json({
        name: host.name,
        hasMore: reviews.length > REVIEW_LIST_MAX,
        reviews: reviews.slice(0, REVIEW_LIST_MAX).map(({ product_id, course_id, ...review }) => ({
          ...review, kind: course_id ? "Course" : product_id ? "Product" : "Service",
        })),
      });
    }
    const count = reviews?.length || 0;
    const avg = count > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
      : 0;

    res.json({ reviews: reviews || [], count, avg });
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/reviews/booking/:id — the CURRENT user's own review for a booking
// (used by the UI to show "you've already reviewed" state per party).
const getBookingReview = async (req, res) => {
  try {
    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("id, guest_id, host_id")
      .eq("id", req.params.id)
      .single();
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (req.user.id !== booking.guest_id && req.user.id !== booking.host_id) {
      return res.status(403).json({ message: "Not authorized to view this review" });
    }

    const { data, error } = await supabaseAdmin
      .from("reviews")
      .select("*")
      .eq("booking_id", req.params.id)
      .eq("reviewer_id", req.user.id)
      .maybeSingle();

    if (error && error.code !== "PGRST116") return safeError(res, error);
    res.json(data || null);
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/reviews/product-purchase/:id — the current user's own review for a product purchase
const getProductPurchaseReview = async (req, res) => {
  try {
    const { data: purchase } = await supabaseAdmin
      .from("product_purchases")
      .select("id, buyer_id, host_id")
      .eq("id", req.params.id)
      .single();
    if (!purchase) return res.status(404).json({ message: "Purchase not found" });
    if (req.user.id !== purchase.buyer_id && req.user.id !== purchase.host_id) {
      return res.status(403).json({ message: "Not authorized to view this review" });
    }

    const { data, error } = await supabaseAdmin
      .from("reviews")
      .select("*")
      .eq("product_purchase_id", req.params.id)
      .eq("reviewer_id", req.user.id)
      .maybeSingle();

    if (error && /Could not find the|column.*does not exist/i.test(error.message || "")) {
      return res.json(null);
    }
    if (error && error.code !== "PGRST116") return safeError(res, error);
    res.json(data || null);
  } catch (error) {
    safeError(res, error);
  }
};

const schemaMissing = error => ["42703", "PGRST200", "PGRST204"].includes(error?.code);

// kind is selected by the route, never taken from a client-supplied table name.
async function savePurchaseReview(req, res, kind, id, editing) {
  const { rating, comment } = req.body;
  const key = kind + "_purchase_id";
  const item = kind + "_id";
  const { data: purchase, error: readError } = await supabaseAdmin.from(kind + "_purchases")
    .select("id, buyer_id, host_id, payment_status, " + item).eq("id", id).maybeSingle();
  if (readError) return safeError(res, readError);
  if (!purchase) return res.status(404).json({ message: "Purchase not found" });
  if (purchase.buyer_id !== req.user.id || purchase.host_id === req.user.id)
    return res.status(403).json({ message: "Only the verified buyer can review this purchase" });
  if (purchase.payment_status !== "paid")
    return res.status(400).json({ message: "Only completed purchases can be reviewed" });
  if (!editing && await refuseReview(res, purchase.host_id)) return;

  const patch = {};
  if (rating != null) {
    if (!["number", "string"].includes(typeof rating) || !Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5)
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5" });
    patch.rating = Number(rating);
  }
  if (comment !== undefined) {
    if (comment !== null && typeof comment !== "string")
      return res.status(400).json({ message: "Invalid comment" });
    patch.comment = comment;
  }
  if (!Object.keys(patch).length) return res.status(400).json({ message: "Nothing to update" });

  const table = supabaseAdmin.from("reviews");
  const write = editing
    ? table.update(patch).eq(key, id).eq("reviewer_id", req.user.id).eq("direction", "guest_to_host")
    : table.insert({
        ...patch, [key]: id, [item]: purchase[item], reviewer_id: req.user.id,
        host_id: purchase.host_id, subject_id: purchase.host_id, direction: "guest_to_host",
      });
  const { data, error } = await write.select("id, rating, comment, created_at").maybeSingle();
  if (error?.code === "23505") return res.status(409).json({ message: "You have already reviewed this purchase" });
  if (schemaMissing(error)) return res.status(409).json({ message: "Reviews are not yet available for this purchase" });
  if (error) return safeError(res, error);
  if (!data) return res.status(404).json({ message: "No review to edit" });

  require("../services/badgeEngine").evaluate({ vendorIds: [purchase.host_id] })
    .catch(e => console.error("Badge evaluation error:", e.message));
  if (!editing) inAppNotify({
    userId: purchase.host_id, role: "host", type: "REVIEW_RECEIVED",
    title: "New " + kind + " review received", body: data.rating + "\u2605", link: "/dashboard/" + kind + "s",
  });
  return res.status(editing ? 200 : 201).json(data);
}

const updatePurchaseReview = kind => async (req, res) => {
  try {
    return await savePurchaseReview(req, res, kind, req.params.id, true);
  } catch (error) { safeError(res, error); }
};

// Include moderated reviews for their author only. Edits preserve moderation status.
const getSubmittedReviews = async (req, res) => {
  try {
    const page = Number(req.query.page ?? 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 1000000)
      return res.status(400).json({ message: "Invalid page" });
    const start = page * REVIEW_LIST_MAX;
    const read = withCourses => supabaseAdmin.from("reviews")
      .select("id, rating, comment, created_at, status, booking_id, bookings(services(title)), product_purchase_id, products(title)" +
        (withCourses ? ", course_purchase_id, courses(title)" : ""))
      .eq("reviewer_id", req.user.id).eq("direction", "guest_to_host")
      .order("created_at", { ascending: false }).order("id").range(start, start + REVIEW_LIST_MAX);
    let result = await read(true);
    if (schemaMissing(result.error)) result = await read(false);
    if (result.error) return safeError(res, result.error);
    res.json({ reviews: result.data.slice(0, REVIEW_LIST_MAX), hasMore: result.data.length > REVIEW_LIST_MAX });
  } catch (error) { safeError(res, error); }
};

module.exports = {
  createReview, updateReview, getReceivedReviews, getHostReviews, getBookingReview,
  getProductPurchaseReview, getSubmittedReviews,
  updateProductPurchaseReview: updatePurchaseReview("product"),
  updateCoursePurchaseReview: updatePurchaseReview("course"),
};
