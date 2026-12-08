<?php
/**
 * Plugin Name:       Meeticulous Booking
 * Plugin URI:        https://meeticulous.com
 * Description:       Show your Meeticulous booking page on any post or page. Add the [meeticulous] shortcode, or a Shortcode block in the editor.
 * Version:           1.2.0
 * Requires at least: 5.0
 * Requires PHP:      7.0
 * Author:            Meeticulous
 * Author URI:        https://meeticulous.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       meeticulous-booking
 */

if (!defined('ABSPATH')) {
    exit;
}

define('MEETICULOUS_ORIGIN', 'https://meeticulous.com');

/**
 * [meeticulous]                                  → inline booking, username from Settings → Meeticulous
 * [meeticulous username="your-username"]         → any host
 * [meeticulous service="slug"]                   → one service directly
 * [meeticulous mode="popup" text="Book a call"]  → a button that opens booking in a popup
 * [meeticulous mode="floating"]                  → a "Book now" button pinned to the corner
 * [meeticulous mode="popup" color="#960D32"]     → button colour (default: your Meeticulous theme colour)
 * [meeticulous redirect="https://site/thanks"]   → go to your thank-you page after a booking
 * [meeticulous prefill="user"]                   → fill in the signed-in WordPress user's name/email/phone
 *
 * Every booking also fires a "meeticulous:booking" event on the page and, with Google Tag
 * Manager, a dataLayer "meeticulous_booking" event (see embed.js for the fields).
 *
 * Output is the same markup the website widget uses; embed.js turns it into the booking iframe.
 */
function meeticulous_booking_shortcode($atts) {
    $atts = shortcode_atts(
        array(
            'username' => get_option('meeticulous_username', ''),
            'service'  => '',
            'mode'     => 'inline',
            'text'     => '',
            'color'    => '',
            'redirect' => '',
            'prefill'  => '',
        ),
        $atts,
        'meeticulous'
    );
    $username = sanitize_title($atts['username']);
    $service  = sanitize_title($atts['service']);
    $mode     = in_array($atts['mode'], array('inline', 'popup', 'floating'), true) ? $atts['mode'] : 'inline';

    if ($username === '') {
        // Only editors see the hint; visitors see nothing rather than a broken box.
        return current_user_can('edit_posts')
            ? '<p>' . esc_html__('Meeticulous: add your username in Settings → Meeticulous, or use [meeticulous username="you"].', 'meeticulous-booking') . '</p>'
            : '';
    }

    wp_enqueue_script('meeticulous-embed', MEETICULOUS_ORIGIN . '/embed.js', array(), null, true);

    $attrs = ' data-username="' . esc_attr($username) . '"';
    if ($service !== '') {
        $attrs .= ' data-service="' . esc_attr($service) . '"';
    }
    if ($mode !== 'inline') {
        $color = sanitize_hex_color($atts['color']);
        if (!$color) {
            $color = meeticulous_booking_theme_color($username);
        }
        $attrs .= ' data-mode="' . esc_attr($mode) . '"';
        if ($atts['text'] !== '') {
            $attrs .= ' data-text="' . esc_attr($atts['text']) . '"';
        }
        if ($color) {
            $attrs .= ' data-color="' . esc_attr($color) . '"';
        }
    }

    $redirect = esc_url_raw($atts['redirect'], array('http', 'https'));
    if ($redirect !== '') {
        $attrs .= ' data-redirect="' . esc_attr($redirect) . '"';
    }

    // Opt-in only: this writes the visitor's own details into the page HTML. A page cache
    // that caches signed-in pages would serve them to other visitors — most don't, but
    // that is why it is not the default.
    if ($atts['prefill'] === 'user' && is_user_logged_in()) {
        $u     = wp_get_current_user();
        $name  = trim($u->first_name . ' ' . $u->last_name);
        $phone = get_user_meta($u->ID, 'billing_phone', true); // WooCommerce, when present
        if ($name === '') {
            $name = $u->display_name;
        }
        if ($name !== '') {
            $attrs .= ' data-name="' . esc_attr($name) . '"';
        }
        if ($u->user_email) {
            $attrs .= ' data-email="' . esc_attr($u->user_email) . '"';
        }
        if (is_string($phone) && $phone !== '') {
            $attrs .= ' data-phone="' . esc_attr($phone) . '"';
        }
    }

    return '<div class="meeticulous-embed"' . $attrs . '></div>';
}

/**
 * The host's theme colour from their public Meeticulous profile, cached 12 hours so a
 * page view never waits on our API. Empty string on any failure → embed.js uses maroon.
 */
function meeticulous_booking_theme_color($username) {
    $key    = 'meeticulous_color_' . md5($username);
    $cached = get_transient($key);
    if ($cached !== false) {
        return $cached;
    }
    $color = '';
    $res   = wp_remote_get(MEETICULOUS_ORIGIN . '/api/host/' . rawurlencode($username), array('timeout' => 3));
    if (!is_wp_error($res) && wp_remote_retrieve_response_code($res) === 200) {
        $body  = json_decode(wp_remote_retrieve_body($res), true);
        $color = isset($body['host']['theme_color']) ? (string) sanitize_hex_color($body['host']['theme_color']) : '';
    }
    // A failure is cached for an hour only, so a blip doesn't pin maroon for half a day.
    set_transient($key, $color, $color !== '' ? 12 * HOUR_IN_SECONDS : HOUR_IN_SECONDS);
    return $color;
}
add_shortcode('meeticulous', 'meeticulous_booking_shortcode');

/* ── Settings → Meeticulous (one field: the default username) ─────────────── */

function meeticulous_booking_register_setting() {
    register_setting('meeticulous_booking', 'meeticulous_username', array(
        'type'              => 'string',
        'sanitize_callback' => 'sanitize_title',
        'default'           => '',
    ));
}
add_action('admin_init', 'meeticulous_booking_register_setting');

function meeticulous_booking_add_page() {
    add_options_page('Meeticulous', 'Meeticulous', 'manage_options', 'meeticulous-booking', 'meeticulous_booking_render_page');
}
add_action('admin_menu', 'meeticulous_booking_add_page');

function meeticulous_booking_render_page() {
    if (!current_user_can('manage_options')) {
        return;
    }
    ?>
    <div class="wrap">
        <h1><?php esc_html_e('Meeticulous Booking', 'meeticulous-booking'); ?></h1>
        <form method="post" action="options.php">
            <?php settings_fields('meeticulous_booking'); ?>
            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row"><label for="meeticulous_username"><?php esc_html_e('Your username', 'meeticulous-booking'); ?></label></th>
                    <td>
                        <code><?php echo esc_html(MEETICULOUS_ORIGIN); ?>/</code>
                        <input name="meeticulous_username" id="meeticulous_username" type="text" class="regular-text"
                               value="<?php echo esc_attr(get_option('meeticulous_username', '')); ?>" />
                        <p class="description"><?php esc_html_e('The part after meeticulous.com/ in your booking link.', 'meeticulous-booking'); ?></p>
                    </td>
                </tr>
            </table>
            <?php submit_button(); ?>
        </form>
        <h2><?php esc_html_e('How to use', 'meeticulous-booking'); ?></h2>
        <p><?php esc_html_e('Add this shortcode to any page or post (in the block editor, use a Shortcode block):', 'meeticulous-booking'); ?></p>
        <p><code>[meeticulous]</code></p>
        <p><?php esc_html_e('To open one service directly:', 'meeticulous-booking'); ?> <code>[meeticulous service="your-service-slug"]</code></p>
        <p><?php esc_html_e('A button that opens booking in a popup:', 'meeticulous-booking'); ?> <code>[meeticulous mode="popup" text="Book a call"]</code></p>
        <p><?php esc_html_e('A "Book now" button pinned to the corner of the page:', 'meeticulous-booking'); ?> <code>[meeticulous mode="floating"]</code></p>
        <p><?php esc_html_e('Go to your thank-you page after a booking:', 'meeticulous-booking'); ?> <code>[meeticulous redirect="https://your-site.com/thank-you"]</code></p>
        <p><?php esc_html_e('Fill in the signed-in member’s name, email and phone:', 'meeticulous-booking'); ?> <code>[meeticulous prefill="user"]</code></p>
        <p><?php esc_html_e('Conversion tracking: each booking sends a "meeticulous_booking" event to Google Tag Manager (with value and currency) and fires a "meeticulous:booking" event on the page.', 'meeticulous-booking'); ?></p>
    </div>
    <?php
}

function meeticulous_booking_settings_link($links) {
    array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=meeticulous-booking')) . '">' . esc_html__('Settings', 'meeticulous-booking') . '</a>');
    return $links;
}
add_filter('plugin_action_links_' . plugin_basename(__FILE__), 'meeticulous_booking_settings_link');
