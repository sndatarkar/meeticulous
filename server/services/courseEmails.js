'use strict';
// "You are in": the buyer's email, and WhatsApp when the number is known, after enrolling
// in a course, paid or free. Callers run it in the background once per NEW purchase row.
// Never throws: access is already granted.
// WhatsApp goes out only when notification_events.COURSE_ENROLLED has whatsapp_enabled and a
// live provider (AiSensy campaign "Course Enrolled - Customer", v3.266). Its template takes
// {{1}} name, {{2}} course, {{3}} host, {{4}} amount or "Free", {{5}} link — keep this order.
const { supabaseAdmin } = require('../config/supabase');
const NotificationEngine = require('./notificationEngine');
const { formatInr } = require('../utils/bookingEmailExtras');
const { isHostPageClosed } = require('./hostPage');

async function sendCourseEnrolled({ courseId, email, phone = null, name, buyerId = null, amountInr = 0 }) {
  try {
    if (!email && !phone) return;
    const { data: course } = await supabaseAdmin.from('courses')
      .select('id, title, slug, delivery_mode, profiles!courses_host_id_fkey(name, username)')
      .eq('id', courseId).maybeSingle();
    const host = course?.profiles;
    if (!host?.username) return;
    const base = process.env.CLIENT_URL || 'https://meeticulous.com';
    const amountLabel = amountInr > 0 ? formatInr(amountInr) : 'Free';
    // Closed page: the course URL opens only for a signed-in buyer, so send them to the list that signs them in.
    const courseUrl = await isHostPageClosed({ username: host.username })
      ? `${base}/user/courses` : `${base}/${host.username}/courses/${course.slug || course.id}/enrolled`;
    const hostName = host.name || host.username;
    await NotificationEngine.send({
      event: 'COURSE_ENROLLED',
      data: {
        email, phone: phone || undefined, name: name || '',
        audience: 'customer',
        templateParams: [name || 'there', course.title, hostName, amountLabel, courseUrl],
        recipientUserId: buyerId,
        emailData: {
          course_title: course.title,
          host_name: hostName,
          amount_label: amountLabel,
          shared_folder: course.delivery_mode === 'online' ? '1' : '',
          course_url: courseUrl,
        },
      },
    });
  } catch (err) {
    console.error('course enrolled email (non-fatal):', err.message);
  }
}

module.exports = { sendCourseEnrolled };
