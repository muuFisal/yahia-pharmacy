<?php

return [
    // One disk for upload, delete and URL generation.
    'disk' => env('MEDIA_DISK', 'public'),

    // Fallback image; never deleted by ImageManager.
    'default_image' => 'defaults/placeholder.png',
];
