<?php
/**
 * Plugin Name:       Meeticulous Booking
 * Plugin URI:        https://meeticulous.com
 * Description:       Show your Meeticulous booking page on any post or page. Add the [meeticulous] shortcode, or a Shortcode block in the editor.
 * Version:           1.0.0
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
 * [meeticulous]                                  → uses the username from Settings → Meeticulous
 * [meeticulous username="your-username"]         → any host
 * [meeticulous username="you" service="slug"]    → one service directly
 *
 * Output is the same markup the website widget uses; embed.js turns it into the booking iframe.
 */
function meeticulous_booking_shortcode($atts) {
    $atts = shortcode_atts(
        array('username' => get_option('meeticulous_username', ''), 'service' => ''),
        $atts,
        'meeticulous'
    );
    $username = sanitize_title($atts['username']);
    $service  = sanitize_title($atts['service']);

    if ($username === '') {
        // Only editors see the hint; visitors see nothing rather than a broken box.
        return current_user_can('edit_posts')
            ? '<p>' . esc_html__('Meeticulous: add your username in Settings → Meeticulous, or use [meeticulous username="you"].', 'meeticulous-booking') . '</p>'
            : '';
    }

    wp_enqueue_script('meeticulous-embed', MEETICULOUS_ORIGIN . '/embed.js', array(), null, true);

    return sprintf(
        '<div class="meeticulous-embed" data-username="%s"%s></div>',
        esc_attr($username),
        $service !== '' ? ' data-service="' . esc_attr($service) . '"' : ''
    );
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
    </div>
    <?php
}

function meeticulous_booking_settings_link($links) {
    array_unshift($links, '<a href="' . esc_url(admin_url('options-general.php?page=meeticulous-booking')) . '">' . esc_html__('Settings', 'meeticulous-booking') . '</a>');
    return $links;
}
add_filter('plugin_action_links_' . plugin_basename(__FILE__), 'meeticulous_booking_settings_link');
