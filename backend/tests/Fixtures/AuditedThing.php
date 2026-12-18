<?php

namespace Tests\Fixtures;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AuditedThing extends Model
{
    use Auditable, SoftDeletes;

    protected $table = 'audited_things';

    protected $guarded = [];

    protected array $auditExclude = ['secret_note'];
}
