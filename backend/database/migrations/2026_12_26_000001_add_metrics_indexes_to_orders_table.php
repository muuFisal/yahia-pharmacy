<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** KPI windows: "created today" ranges on created_at; "delivered this month" ranges on (status, delivered_at). */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->index('created_at');
            $table->index(['status', 'delivered_at']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex(['created_at']);
            $table->dropIndex(['status', 'delivered_at']);
        });
    }
};
