<?php

/* Overrides the fisal/laravel-otp defaults: a code locks after 5 wrong attempts. */
return [
    'max_attempts' => (int) env('OTP_MAX_ATTEMPTS', 5),
];
