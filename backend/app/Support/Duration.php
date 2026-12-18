<?php

namespace App\Support;

/** Human durations with locale-correct number agreement (Arabic dual / plural / singular-accusative ranges). */
class Duration
{
    /** Whole hours when the span is a clean multiple of 60 minutes, otherwise minutes. */
    public static function humanize(int $minutes, string $locale): string
    {
        $minutes = max(1, $minutes);

        if ($minutes >= 60 && $minutes % 60 === 0) {
            return trans_choice('duration.hours', intdiv($minutes, 60), [], $locale);
        }

        return trans_choice('duration.minutes', $minutes, [], $locale);
    }
}
