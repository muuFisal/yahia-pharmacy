<?php

namespace App\Exceptions;

use Illuminate\Auth\AuthenticationException;

/**
 * A just-rotated refresh token was replayed inside the grace window while its successor is still unused:
 * a concurrent refresh, not theft. Rejected with 401 but nothing is revoked and the cookie is NOT cleared
 * (clearing it could wipe the winner's fresh cookie if responses arrive out of order).
 */
class RefreshRaceException extends AuthenticationException {}
