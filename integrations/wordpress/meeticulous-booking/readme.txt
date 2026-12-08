=== Meeticulous Booking ===
Contributors: meeticulous
Tags: booking, appointments, scheduling, calendar, payments
Requires at least: 5.0
Tested up to: 6.7
Requires PHP: 7.0
Stable tag: 1.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Let visitors book and pay for your Meeticulous sessions without leaving your WordPress site.

== Description ==

Shows your Meeticulous booking page inside any post or page. Guests pick a session, choose a time, verify with an OTP and pay. All of it happens on your site.

== Installation ==

1. Plugins → Add New → Upload Plugin, and choose meeticulous-booking.zip.
2. Activate it.
3. Settings → Meeticulous: enter your username (the part after meeticulous.com/ in your booking link).
4. Add [meeticulous] to any page. In the block editor, use a Shortcode block.

To open one service directly: [meeticulous service="your-service-slug"]
To show another host: [meeticulous username="their-username"]
A button that opens booking in a popup: [meeticulous mode="popup" text="Book a call"]
A "Book now" button pinned to the corner: [meeticulous mode="floating"]
Button colour: add color="#960D32" (default: your Meeticulous theme colour)
Thank-you page after a booking: [meeticulous redirect="https://your-site.com/thank-you"]
Fill in the signed-in member's details: [meeticulous prefill="user"]

Conversion tracking: every booking pushes a "meeticulous_booking" event to Google Tag Manager's dataLayer (booking_id, service, value, currency) and fires a "meeticulous:booking" DOM event on the page. No guest name, email or phone is included.

== External services ==

This plugin loads https://meeticulous.com/embed.js, reads your public theme colour from https://meeticulous.com/api/host/<username> (cached 12 hours), and shows https://meeticulous.com/embed/<username> in an iframe. Bookings, OTP checks and payments (through Razorpay) are handled by Meeticulous.
Terms: https://meeticulous.com/terms
Privacy: https://meeticulous.com/privacy

== Changelog ==

= 1.2.0 =
* Booking event for conversion tracking (GTM dataLayer + DOM event), redirect after booking, prefill for signed-in users.

= 1.1.0 =
* Popup button and floating button modes (mode, text, color).

= 1.0.0 =
* First release: [meeticulous] shortcode and a settings page.
