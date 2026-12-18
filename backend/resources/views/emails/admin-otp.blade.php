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
        <h1 style="margin:0 0 16px;font-size:20px;color:#0f766e;">{{ $brand }}</h1>
        <p style="margin:0 0 12px;font-size:15px;color:#1f2937;">{{ __("auth.otp_{$purpose}_intro", [], $locale) }}</p>
        <p dir="ltr" style="margin:20px 0;text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:#0f766e;">{{ $code }}</p>
        <p style="margin:0 0 12px;font-size:14px;color:#4b5563;">{{ __('auth.otp_expires', ['minutes' => $minutes], $locale) }}</p>
        <p style="margin:0;font-size:13px;color:#6b7280;">{{ __('auth.otp_ignore', [], $locale) }}</p>
    </td></tr>
</table>
</body>
</html>
