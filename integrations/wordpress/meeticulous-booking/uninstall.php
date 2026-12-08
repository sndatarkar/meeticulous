<?php
// Runs when the plugin is deleted from Plugins → Installed Plugins.
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}
delete_option('meeticulous_username');
