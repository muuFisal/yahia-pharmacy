<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $dir }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ __("auth.otp_{$purpose}_subject", ['brand' => $brand], $locale) }}</title>
</head>
<body style="margin:0;padding:24px;background:#f4f6f8;font-family:Tahoma,Arial,sans-serif;direction:{{ $dir }};text-align:{{ $dir === 'rtl' ? 'right' : 'left' }};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e3e8ee;">
    <tr><td style="padding:28px;">
        @if ($logo)
            <img src="{{ $logo }}" alt="{{ $brand }}" height="48" style="display:block;margin:0 0 12px;height:48px;max-width:200px;width:auto;border:0;">
        @endif
        <h1 style="margin:0 0 16px;font-size:20px;color:{{ $color }};">{{ $brand }}</h1>
        <p style="margin:0 0 12px;font-size:15px;color:#1f2937;">{{ __("auth.otp_{$purpose}_intro", [], $locale) }}</p>
        <p dir="ltr" style="margin:20px 0;text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:{{ $color }};">{{ $code }}</p>
        <p style="margin:0 0 12px;font-size:14px;color:#4b5563;">{{ __('auth.otp_expires', ['duration' => $duration], $locale) }}</p>
        @if ($actionUrl)
            <p style="margin:20px 0;text-align:center;"><a href="{{ $actionUrl }}" style="display:inline-block;padding:12px 28px;background:{{ $color }};color:#ffffff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:bold;">{{ __("auth.otp_{$purpose}_cta", [], $locale) }}</a></p>
            <p style="margin:0 0 12px;font-size:12px;color:#6b7280;word-break:break-all;">{{ __("auth.otp_{$purpose}_link_hint", [], $locale) }} <a href="{{ $actionUrl }}" dir="ltr" style="color:{{ $color }};">{{ $actionUrl }}</a></p>
        @endif
        <p style="margin:0;font-size:13px;color:#6b7280;">{{ __("auth.otp_{$purpose}_ignore", [], $locale) }}</p>
    </td></tr>
</table>
</body>
</html>
