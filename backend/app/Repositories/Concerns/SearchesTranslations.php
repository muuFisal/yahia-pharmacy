<?php

namespace App\Repositories\Concerns;

use Illuminate\Database\Eloquent\Builder;

trait SearchesTranslations
{
    /**
     * Case- and accent-insensitive LIKE on one locale of a JSON translation column. JSON_UNQUOTE yields a
     * binary-collated string, so the collation is forced; the locale path is a binding, never interpolated.
     *
     * @param  Builder<*>  $query
     */
    protected static function orWhereTranslationLike(Builder $query, string $column, string $code, string $term): void
    {
        $table = $query->getModel()->getTable();

        $query->orWhereRaw(
            "JSON_UNQUOTE(JSON_EXTRACT({$table}.{$column}, ?)) COLLATE utf8mb4_unicode_ci LIKE ?",
            ['$."'.str_replace('"', '', $code).'"', $term],
        );
    }

    /** Wraps a user search in `%…%`, escaping the LIKE wildcards so they match literally. */
    protected static function likeTerm(string $search): string
    {
        return '%'.addcslashes($search, '%_\\').'%';
    }
}
