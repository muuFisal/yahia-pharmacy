<?php

namespace App\Http\Resources\Admin\Customers;

use App\Models\Customer;
use Illuminate\Http\Request;

/** @mixin Customer */
class CustomerResource extends CustomerListResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [...parent::toArray($request), 'last_address' => $this->last_address];
    }
}
