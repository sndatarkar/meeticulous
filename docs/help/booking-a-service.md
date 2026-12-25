---
last_verified: 2026-12-09
verified_against: server/controllers/bookingController.js, server/lib/cancellationPolicy.js, server/lib/pricingEngine.js
product_area: booking
---

# Booking a service

Booking on Meeticulous takes a minute, and you don't need an account to do it.

## How to book

1. Open the host's page (their link looks like `meeticulous.com/their-name`) and pick the service you want.
2. Choose a date and time from the slots shown. Only times the host is actually free will appear.
3. Enter your details. If you're not signed in, we'll send a 6-digit code by WhatsApp and email to confirm it's you (email is the most reliable one right now).
4. Pay for the service. Once payment goes through, your booking is confirmed and you get a confirmation by email, and on WhatsApp where available.

## Do I need to pay?

If the service has a price, yes — you pay when you book, so the slot is yours and confirmed on the spot. On appointments of {{feeFloor}} or more, a **Platform Fee** of {{platformFee}} (GST included) is added at checkout on top of the service price. There's no Platform Fee on cheaper appointments, free services, products, courses or memberships.

If the host offers the service for free, there's no payment step — the booking confirms straight away.

## Why can't I pick a certain time?

The times you see are the host's available slots: their working hours, minus anything already booked or blocked. If a slot you wanted is gone, someone booked it first — pick another time or try a different day.

## Where do I see my booking?

Everything you've booked lives on your [My Bookings](/user/my-bookings) page. Sign in any time with your phone number to view, reschedule, or cancel — or use the manage booking link in your confirmation email, no login needed.

Still stuck at checkout? Reach us from the [Help](/help) page and we'll sort it out.

## Do I need an account to make a booking?

No. You don't need to create an account separately — it's created automatically when you make your first booking.

## Can I book a service without signing up?

Yes. You can book directly. The platform automatically creates your guest account during your first booking.

## Can I book free services?

Yes. Free services don't require payment and are confirmed immediately after booking.

## Can I book paid services?

Yes. Paid services require successful payment through Razorpay before your booking is confirmed.

## How do I know if my booking is confirmed?

Your booking is confirmed after successful payment for paid services, or instantly for free services. You'll also receive a confirmation email and/or WhatsApp message.

## Can I book multiple services?

Yes. You can make multiple bookings as long as the selected services and time slots are available.

## Can I make multiple bookings on the same day?

Yes. Multiple bookings are allowed provided the selected time slots do not overlap.

## Can I book a service for someone else?

Yes. There's no separate attendee field, so either book with your own details and add their name in **Notes**, or enter their details if they can share the verification code with you.

## Can I book my own service (as the host)?

No. Hosts can't book their own service from their own account — the system blocks it. To test your booking flow, use a different phone number or a separate guest account.

## How are available slots calculated?

Available slots are calculated using the host's working hours, blocked dates, existing bookings, and connected Google Calendar events.

## Can I book outside a host's working hours?

No. Bookings can only be made during the host's available working hours.

## What happens if someone books my selected slot before I pay?

The slot becomes unavailable, and you'll need to choose another available time slot.

## Can two customers book the same slot?

No. Each available time slot can only be booked once.

## Why is my booking still pending?

Your payment may still be under verification. The platform automatically checks payment status before confirming your booking.

## My payment was successful but my booking still shows unpaid — what should I do?

Please wait about 15 minutes. The platform automatically reconciles delayed payments. If it still shows unpaid after that, contact support with your payment ID.

## Why did my payment fail?

Failed or declined payments are not charged. You can safely retry the payment.

## Can I cancel my booking?

Yes. If cancellation is allowed, open your booking and select **Cancel**.

## How do I cancel a booking?

Go to your [My Bookings](/user/my-bookings) page, open the booking you want to cancel, and click the **Cancel** option.

## Can I reschedule my booking?

Yes, if your host is on the **Pro** plan — then you can pick another available slot yourself. If the host is on Starter, you'll see "This host doesn't offer self-serve rescheduling"; message the host and they can move it for you.

## How do I reschedule my booking?

Open your booking, click **Reschedule**, select a new available time, and confirm the change.

## Is there a fee for rescheduling?

Your **first reschedule is free.** From the **second reschedule onward**, a ₹10 fee applies only if the host has set one — you'll always see it before you confirm. Many hosts don't charge at all.

## Can I reschedule a cancelled booking?

No. Once a booking is cancelled, it cannot be rescheduled.

## Why can't I reschedule my booking?

Usually one of these: the host isn't on Pro (self-serve rescheduling is a Pro feature — message the host instead), the booking is already in the past, or you see "Reschedule is currently disabled", which means rescheduling is paused across Meeticulous for now.

## Who can cancel a booking?

The guest, the host, or an administrator can cancel a booking depending on their permissions.

## Do I need OTP verification before booking?

Yes. Phone verification using OTP may be required during the booking process.

## Will I receive a booking confirmation?

Yes. Once confirmed, you'll receive a confirmation via email and/or WhatsApp.

## Will I receive booking reminders?

Yes. Reminders go out automatically 24 hours and 1 hour before your appointment, by email and on WhatsApp where available.

## What if I don't receive my booking confirmation?

Check your email inbox, spam folder, and WhatsApp. If you still haven't received it, contact support.

## Can I see my booking history?

Yes. Your completed and previous bookings remain available in [My Bookings](/user/my-bookings).

## Can I leave a review after my booking?

Yes. Once your booking is completed, you'll be able to submit a review and rating. Some hosts don't take reviews; you won't see the option for those.

## Can I review before my appointment?

No. Reviews can only be submitted after the booking has been completed.

## Can I edit my booking details?

Only supported actions such as rescheduling or cancellation are available after booking confirmation.

## Can I change the booked service?

No. To choose another service, you'll need to make a new booking.

## Can I change the host after booking?

No. Bookings are linked to the selected host and cannot be transferred.

## Which payment gateway is used?

Meeticulous securely processes payments using Razorpay.

## What payment methods are supported?

Payments are processed securely through Razorpay using the payment options available in its checkout.

## Can I get a refund if I cancel my booking?

Yes, and you don't need to ask. Our team reviews it and sends it back to your original payment method. Cancel 24 hours or more before the session and you get 100% of the service price; 6–24 hours before, 50%; under 6 hours, nothing. The Platform Fee and gateway fee aren't refunded. See [Refunds and failed payments](/help/docs/refunds-and-failed-payments).

## How long does booking confirmation take?

Booking confirmation is usually immediate after successful payment verification.

## What happens after my session is completed?

Your booking status changes to **Completed**, and you'll be able to leave a review.

## Can I book if the host is on vacation?

No. Vacation dates and blocked dates are unavailable for booking.

## Does Google Calendar affect available slots?

Yes. Connected Google Calendar events automatically block busy time slots from being booked.

## Can I receive booking updates on WhatsApp?

Yes. Booking confirmations and reminders may be sent via WhatsApp when available.

## What booking statuses can I see?

A booking can have statuses such as **Pending**, **Confirmed**, **Completed**, or **Cancelled**.

## Why was my booking automatically completed?

The platform automatically marks completed appointments using a background job after the scheduled session has ended.

## Can support modify my booking?

Support may assist with booking-related issues, while administrators can view, edit, or cancel bookings when necessary.

## Who should I contact if I have a booking issue?

Contact Meeticulous Support with your Booking ID and payment reference (if applicable). This helps the support team investigate and resolve your issue more quickly.

## Can I book a service from my mobile phone?

Yes. Meeticulous works on mobile devices — browse hosts, select services, and complete your booking directly from your phone. The process works the same as on desktop.

## Do I receive a Booking ID after booking?

Yes. Once your booking is confirmed, a unique Booking ID is generated. Keep it safe — it helps support quickly locate your booking if you need assistance.

## Can I book services for future dates?

Yes. You can book any future date that appears as available on the host's calendar. Available dates depend on the host's schedule and booking settings.

## Can I make a same-day booking?

Yes, if the host has available time slots on the same day. Same-day availability depends on the host's working hours and existing bookings.

## Why is my preferred date unavailable?

It may already be fully booked, blocked by the host, or marked as unavailable. Try selecting another available date from the calendar.

## How do I know the duration of a service?

Each service displays its estimated duration before you book, so you can choose a suitable time slot and plan your schedule.

## Can I see the service price before booking?

Yes. Every service clearly displays its price before checkout. If the service is free, that's shown on the booking page too.

## What information do I need before booking?

Your first name, email (required), phone number and state. Billing details and a GSTIN are optional. If payment is required, you'll also need a supported payment method.

## Can I change my appointment date after payment?

Yes, if your host is on Pro. Open your booking and choose a new available slot — the first reschedule is free. Otherwise, message the host and they can move it for you.

## Can I book at midnight or outside business hours?

You can make a booking online at any time. However, the appointment itself can only be scheduled during the host's available working hours.

## What happens if the host cancels my booking?

You'll receive a notification and a **full refund**, Platform Fee included, back to your original payment method.

## Can I book recurring appointments?

Currently each booking is made individually. If you need multiple appointments, create separate bookings.

## How do I know which slots are available?

Only available slots are displayed during booking. They're automatically calculated based on the host's schedule, blocked dates, and existing appointments.

## Can I book multiple services in one transaction?

Each booking is generally handled separately. For multiple services, complete individual bookings for each one.

## Can I save a booking without paying?

For paid services, your booking is confirmed only after successful payment. Unpaid bookings may not reserve your selected time slot.

## What if I accidentally close the payment window?

If your payment wasn't completed, return and try booking again. If money was deducted, wait for payment verification before attempting another payment.

## Can I use someone else's phone number for booking?

It's recommended to use your own number, since OTP verification and booking notifications are sent to that number.

## Can I update my contact details after booking?

Your name, photo and date of birth can be changed from your [Profile](/user/profile). Your phone number and email are read-only there — email team@meeticulous.com to change them.

## Can I download my booking confirmation?

You can always access your booking details from [My Bookings](/user/my-bookings) after logging in.

## What if I miss my appointment?

A guest no-show isn't refunded. If it was the **host** who didn't show up, email team@meeticulous.com within 7 days of the slot with your booking ID for a full refund.

## Can I join my appointment early?

Join at your scheduled booking time unless the host has provided different instructions.

## How do I contact the host after booking?

Any communication details shared by the host are available with your booking information. Use the official platform whenever possible.

## Can I share my booking with another person?

Bookings are generally intended for the customer who made them. To transfer a booking, contact support first.

## Can I delete my booking history?

No. Your booking history is kept so you can track previous appointments and support future requests.

## What happens if my internet disconnects during booking?

If the booking wasn't completed, reopen the booking page and continue. If payment was processed, wait for confirmation before paying again.

## Can I book without receiving email notifications?

Yes. Email notifications are helpful but not mandatory — your booking status is always viewable from [My Bookings](/user/my-bookings).

## Can I receive only WhatsApp notifications?

The platform may send updates through both email and WhatsApp when available. Delivery depends on your registered contact details.

## What should I do if my booking disappears?

Refresh the page and log in again. If it's still missing, contact support with your Booking ID or registered phone number.

## Can I search for my bookings?

Yes. After logging in, visit [My Bookings](/user/my-bookings) to view your active, upcoming, and completed bookings.

## Will my booking expire if I don't pay?

For paid services, payment is required to confirm your booking. If payment isn't completed, your selected slot may become available for others.

## How long should I wait if payment is still processing?

Please wait up to 15 minutes. The platform automatically checks delayed payment confirmations before requiring manual support.

## Can I retry payment for the same booking?

If your payment failed, simply attempt the booking again. If payment was deducted, avoid paying again until the status updates.

## What should I do if I entered the wrong booking details?

Contact support as soon as possible. Depending on your booking status, they'll guide you on the best available option.

## Can I book services from different hosts?

Yes. You can book services from multiple hosts independently, provided their available slots fit your schedule.

## Is my booking automatically confirmed after payment?

Yes. Once payment is successfully verified, your booking status changes to **Confirmed** and you'll receive a confirmation notification.

## Can support manually confirm my booking?

Support can investigate booking issues, but bookings are confirmed through the platform after successful payment verification.

## Why does the booking page keep loading?

This can happen due to a slow connection or temporary server issues. Refresh the page and try again after a few moments.

## Can I change the booking time without changing the date?

Yes, if another time slot is free on the same date and your host is on Pro (self-serve rescheduling). Otherwise, message the host.

## Can I book a fully booked service?

No. Once all available slots are filled, choose another date or wait for new availability.

## What happens after I complete my booking?

You'll receive a confirmation notification, reminder messages before the session, and the option to leave a review after completion.

## Will I receive reminders if I booked a free service?

Yes. Free services also receive booking reminders, provided the booking has been successfully confirmed.

## Can I cancel immediately after booking?

Yes, as long as the session hasn't started. The refund follows the standard policy, the same for every host: full refund 24 hours or more before, half from 6 to 24 hours, and none under 6 hours.

## Can I reschedule after missing my appointment?

No. Once the session time has passed, the booking can't be changed — make a new booking instead. If the host didn't show up, see "What if I miss my appointment?" above.

## Can I check whether my payment reached the host?

Check your booking and payment status from your booking details. If there's any discrepancy, support can verify it using your payment reference.

## Why can't I book on weekends?

Weekend availability depends on the host's working schedule. If weekends aren't shown, the host may not accept bookings on those days.

## What should I do if I booked the wrong service?

If the booking hasn't been completed yet, contact support or the host immediately. They'll advise whether cancellation or a new booking is best.

## Can I see upcoming bookings separately?

Yes. [My Bookings](/user/my-bookings) helps you track upcoming, completed, and cancelled appointments in one place.

## What time zone are booking times shown in?

Slots are shown in the **host's time zone**, and the booking page labels which one it is — for most hosts that's **India Standard Time (IST)**. Times aren't converted to your device's time zone, so if you're somewhere else, convert the slot to your local time before you confirm.

## How can I get help with my booking?

Contact Meeticulous Support and provide your Booking ID, registered phone number, and payment reference (if applicable), so the team can investigate and help as quickly as possible.
