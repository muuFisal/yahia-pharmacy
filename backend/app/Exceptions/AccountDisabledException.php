<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/** 403 with API code ACCOUNT_DISABLED: the admin is inactive or soft-deleted. */
class AccountDisabledException extends HttpException
{
    public function __construct()
    {
        parent::__construct(403, __('auth.account_disabled'));
    }
}
