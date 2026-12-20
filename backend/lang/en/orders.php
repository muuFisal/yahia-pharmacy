<?php

return [
    'discount_out_of_range' => 'The discount is out of range: a percentage must be between 0 and 100 and a fixed amount cannot exceed the subtotal.',
    'discount_incomplete' => 'The discount needs both a type and a value.',
    'total_too_large' => 'The order total is too large.',
    'placed' => 'Your order has been received.',
    'unknown_order_item' => 'This line does not belong to the order.',
    'duplicate_product' => 'This product is already a line of the order: change that line\'s quantity instead.',
    'created' => 'The order was created.',
    'updated' => 'The order was updated.',
    'confirmed' => 'The order was confirmed.',
    'delivered' => 'The order was marked as delivered.',
    'cancelled' => 'The order was cancelled.',
    'invalid_phone' => 'Enter a valid Egyptian mobile number.',
    'rejected' => [
        'price_changed' => 'Some prices have changed. Please review your cart.',
        'products_unavailable' => 'Some products are no longer available.',
        'orders_disabled' => 'Ordering is currently unavailable.',
        'below_minimum' => 'Your order is below the minimum order amount.',
        'idempotency_conflict' => 'This request key was already used with a different order.',
        'order_not_editable' => 'Only new orders can be edited.',
        'order_invalid_transition' => 'This order cannot move to that status from its current one.',
    ],
];
