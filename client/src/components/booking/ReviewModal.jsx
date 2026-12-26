import { useState, useEffect } from 'react';
import { ReviewStar } from '../ListingReviews';
import Modal from './Modal';
import { createReview, updateReview, updatePurchaseReview } from '../../services/api';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import useFieldErrors, { FieldError } from '../dashboard/ui/fieldErrors';

function ReviewForm({ booking, purchase, onDone, direction = 'guest_to_host', existing = null }) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRating(existing?.rating || 0);
    setComment(existing?.comment || '');
  }, [existing]);

  const isEdit = !!existing;
  const isHostReviewing = direction === 'host_to_guest';
  const subjectName = purchase?.title || (isHostReviewing
    ? (booking?.guest_name || 'your guest')
    : (booking?.['profiles!bookings_host_id_fkey']?.name || booking?.profiles?.name || 'your host'));

  const fields = useFieldErrors(() => ({ 'review-rating': rating < 1 && 'Pick a rating' }));
  const submit = async () => {
    if (fields.stop()) return;
    setBusy(true);
    try {
      const target = purchase ? { [purchase.kind + '_purchase_id']: purchase.id } : { booking_id: booking.id };
      const payload = { rating, comment };
      const { data } = !isEdit
        ? await createReview({ ...target, ...payload, direction })
        : purchase
          ? await updatePurchaseReview(purchase.kind, purchase.id, payload)
          : await updateReview(booking.id, payload);
      toast.success(isEdit ? 'Review updated' : 'Thanks for the review!');
      onDone?.(data);
    } catch (err) {
      toastError(err, 'Could not submit review');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="text-sm text-gray-500 mb-3">How was your experience with {subjectName}?</p>
      <div id="review-rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`rate ${n}`} onClick={() => setRating(n)}
            aria-pressed={n <= rating} className={`p-1 ${n <= rating ? 'text-maroon' : 'text-gray-300'}`}><ReviewStar size={28} /></button>
        ))}
      </div>
      <FieldError id="review-rating" message={fields.error('review-rating')} />
      <textarea className="fb-input mb-4 mt-3" rows={3} placeholder="Optional comment"
        value={comment} onChange={(e) => setComment(e.target.value)} />
      <button type="button" onClick={submit} disabled={busy}
        className="w-full bg-maroon text-white py-2.5 rounded-full text-sm font-medium disabled:opacity-50">
        {busy ? 'Saving…' : (isEdit ? 'Update review' : 'Submit review')}
      </button>
    </>
  );
}

export default function ReviewModal({ open, onClose, ...formProps }) {
  const title = formProps.existing ? 'Edit your review' : (formProps.direction === 'host_to_guest' ? 'Review your guest' : 'Leave a review');
  return (
    <Modal open={open} title={title} onClose={onClose} centered>
      <ReviewForm {...formProps} />
    </Modal>
  );
}
