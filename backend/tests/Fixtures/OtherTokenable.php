<?php

namespace Tests\Fixtures;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/** Stands in for a future customer model: has Sanctum tokens but is not an Admin. */
class OtherTokenable extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'other_tokenables';

    protected $guarded = [];
}
