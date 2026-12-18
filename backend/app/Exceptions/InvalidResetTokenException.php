<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/** 403 (API code HTTP_403, own message): the reset token is unknown, used, expired or bound to another e-mail. */
class InvalidResetTokenException extends HttpException
{
    public function __construct()
    {
        parent::__construct(403, __('auth.invalid_reset_token'));
    }
}
