<?php

return [
    'length' => 6,
    'reset_expiry_minutes' => 10,
    'invitation_expiry_minutes' => 2880,
    // Send limits per purpose, e-mail and client network.
    'resend_cooldown_seconds' => 60,
    'max_sends_per_hour' => 5,
    'max_sends_per_day' => 10,
    // Ceiling per purpose and e-mail across all clients: must stay well above max_sends_per_day, or one client could lock an admin out.
    'max_sends_per_day_all_clients' => 30,
    'reset_authorization_minutes' => 15,
];
