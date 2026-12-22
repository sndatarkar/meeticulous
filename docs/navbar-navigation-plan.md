# Meeticulous navbar navigation plan

This document records the agreed public navbar proposal. It is a design plan. The current navbar and footer have not been changed.

## Desktop header

`Meeticulous | Product ▾ | Who it's for ▾ | Find Experts | Resources ▾ | Log in | Get started free`

The Meeticulous logo links to `/`. Find Experts links to `/explore`. Log in links to `/login`. The primary button, Get started free, links to `/become-a-host`. On signed-in views, use the existing account controls, including My Bookings for guests and Dashboard for hosts.

## Product

| Label | Existing destination |
| --- | --- |
| Services | `/explore/services` |
| Digital Products | `/explore/products` |
| Community | `/community` |
| Courses | `/explore/courses` |

These four items replace the former Product menu contents. The Explore destinations are marketplace category pages.

## Who it's for

Use ten category headings that group existing profession pages. Headings are menu labels. Individual professions link to their pages.

| Category heading | Profession links |
| --- | --- |
| Healthcare | Doctors `/for/doctors`, Dentists `/for/dentists`, Dermatologists `/for/dermatologists`, Pediatricians `/for/pediatricians`, Gynecologists `/for/gynecologists`, ENT Specialists `/for/ent-specialists`, Ophthalmologists `/for/ophthalmologists` |
| Health & Fitness | Physiotherapists `/for/physiotherapists`, Nutritionists `/for/nutritionists` |
| Finance & Legal | Chartered Accountants `/for/chartered-accountants`, Lawyers `/for/lawyers` |
| Coaching & Consulting | Life Coaches `/for/life-coaches`, Coaches `/for/coaches`, Business Consultants `/for/business-consultant` |
| Beauty & Wellness | Beauticians `/for/salon`, Spas `/for/spa` |
| Education | Educators `/for/educators`, Language Teachers `/for/language-teachers`, Driving Schools `/for/driving-schools` |
| Creative Professionals | Content Creators `/for/content-creators`, Musicians `/for/musicians`, Freelancers `/for/freelancers` |
| Design & Architecture | Architects `/for/architects`, Photo Studios `/for/photo-studios` |
| Sports & Workspaces | Sports Arenas `/for/sports-turf`, Coworking Spaces `/for/coworking-spaces`, Conference Halls `/for/conference-halls` |
| Astrology & Pet Care | Astrologers `/for/astrologers`, Veterinarians `/for/veterinarians` |

Several profession URLs use the shared `/for/:profession` route and its existing content configuration. Keep the category headings as plain text unless dedicated category destinations are built.

## Resources

| Label | Existing destination |
| --- | --- |
| No-show cost calculator | `/tools/no-show-cost-calculator` |
| GST calculator | `/tools/gst-calculator` |
| Earnings calculator | `/earnings-calculator` |
| Message templates | `/templates` |
| Documentation | `/help/docs` |
| Blog | `/blog` |

## Header and footer ownership

To meet the requested no-repeat rule, remove footer entries for Services, Digital Products, Courses, Community, Log in, Earnings calculator, Templates, Documentation/Guides, and Blog when implementing this navbar. Review the footer's Explore links alongside Find Experts, since the footer may keep specific marketplace destinations while the header links to the `/explore` hub. Keep legal, company, and support links in the footer. The logo and signup prompt are branding and conversion elements, so their repetition requires a separate design choice if the rule includes every visible element.

## Behavior

- On desktop, expose Product, Who it's for, and Resources as accessible menus.
- On mobile, show the same order and destinations in collapsible sections.
- Preserve keyboard access, visible focus, and a clear active state.
- Keep the existing account-specific navigation behavior for signed-in guests and hosts.

Source of route verification: `client/src/App.jsx`, `client/src/components/common/Navbar.jsx`, and `client/src/components/common/Footer.jsx`.
