'use strict';
// "You are in": the buyer's email after enrolling in a course, paid or free. Callers run it
// in the background once per NEW purchase row. Never throws: access is already granted.
const { supabaseAdmin } = require('../config/supabase');
const NotificationEngine = require('./notificationEngine');
const { formatInr } = require('../utils/bookingEmailExtras');

async function sendCourseEnrolled({ courseId, email, name, buyerId = null, amountInr = 0 }) {
  try {
    if (!email) return;
    const { data: course } = await supabaseAdmin.from('courses')
      .select('id, title, slug, delivery_mode, profiles!courses_host_id_fkey(name, username)')
      .eq('id', courseId).maybeSingle();
    const host = course?.profiles;
    if (!host?.username) return;
    const base = process.env.CLIENT_URL || 'https://meeticulous.com';
    await NotificationEngine.send({
      event: 'COURSE_ENROLLED',
      data: {
        email, name: name || '',
        audience: 'customer',
        recipientUserId: buyerId,
        emailData: {
          course_title: course.title,
          host_name: host.name || host.username,
          amount_label: amountInr > 0 ? formatInr(amountInr) : 'Free',
          shared_folder: course.delivery_mode === 'online' ? '1' : '',
          course_url: `${base}/${host.username}/courses/${course.slug || course.id}/enrolled`,
        },
      },
    });
  } catch (err) {
    console.error('course enrolled email (non-fatal):', err.message);
  }
}

module.exports = { sendCourseEnrolled };
