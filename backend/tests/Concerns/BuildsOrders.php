<?php

namespace Tests\Concerns;

use App\Enums\OrderStatus;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Permission;
use App\Models\Product;
use App\Models\Role;

/** Fixtures shared by the admin order tests. Needs ActsAsStaff. */
trait BuildsOrders
{
    protected function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'ord-'.uniqid(), 'display_name' => ['ar' => 'أوردرات', 'en' => 'Orders'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    protected function product(array $attributes = []): Product
    {
        return Product::factory()->for(Category::factory()->create())->create($attributes);
    }

    /**
     * Builds an order with consistent totals and snapshot lines.
     *
     * @param  list<array{0: Product, 1: int}>  $lines
     * @param  array<string, mixed>  $attributes
     */
    protected function orderWith(array $lines, array $attributes = []): Order
    {
        $subtotal = '0.00';
        foreach ($lines as [$product, $quantity]) {
            $subtotal = bcadd($subtotal, bcmul((string) $product->price, (string) $quantity, 2), 2);
        }

        $fee = $attributes['delivery_fee'] ?? '0.00';
        $order = Order::factory()->create(array_replace([
            'status' => OrderStatus::New,
            'subtotal' => $subtotal,
            'discount_amount' => '0.00',
            'delivery_fee' => $fee,
            'total' => bcadd($subtotal, $fee, 2),
        ], $attributes));

        foreach ($lines as [$product, $quantity]) {
            OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $product->id,
                'product_name' => $product->getTranslations('name'),
                'unit_price' => (string) $product->price,
                'quantity' => $quantity,
                'line_total' => bcmul((string) $product->price, (string) $quantity, 2),
                'requires_prescription' => $product->requires_prescription,
            ]);
        }

        return $order->fresh();
    }
}
