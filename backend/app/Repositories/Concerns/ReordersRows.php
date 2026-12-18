<?php

namespace App\Repositories\Concerns;

use Illuminate\Support\Facades\DB;

trait ReordersRows
{
    /**
     * Sets sort_order = position (1-based) for the given ids with ONE statement (it also bumps updated_at):
     * UPDATE t SET sort_order = CASE id WHEN ? THEN ? ... END WHERE id IN (...). Every value is a binding.
     *
     * @param  list<int>  $ids
     */
    protected function applySortOrder(string $table, array $ids): void
    {
        if ($ids === []) {
            return;
        }

        $cases = implode(' ', array_fill(0, count($ids), 'WHEN ? THEN ?'));
        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $bindings = [];
        foreach (array_values($ids) as $index => $id) {
            $bindings[] = $id;
            $bindings[] = $index + 1;
        }

        DB::update(
            "UPDATE {$table} SET sort_order = CASE id {$cases} END, updated_at = ? WHERE id IN ({$placeholders}) AND deleted_at IS NULL",
            [...$bindings, now()->toDateTimeString(), ...$ids],
        );
    }
}
