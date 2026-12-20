<?php

namespace App\Exceptions\Orders;

use Illuminate\Contracts\Debug\ShouldntReport;
use RuntimeException;

/**
 * A business-rule rejection of an order. Rendered by ApiExceptionHandler as the standard envelope with
 * `code` = the machine code and `data` = {code, ...payload}; the message is localized (ORDERS_DISABLED may carry its own).
 */
class OrderRejectedException extends RuntimeException implements ShouldntReport
{
    /** @param array<string, mixed> $payload */
    public function __construct(
        public readonly string $errorCode,
        public readonly array $payload = [],
        public readonly int $status = 422,
        ?string $message = null,
    ) {
        parent::__construct($message ?? __('orders.rejected.'.strtolower($errorCode)), $status);
    }
}
