<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->string('sku', 30)->unique();
            $table->string('slug', 120)->unique();
            $table->foreignId('category_id')->constrained('categories')->restrictOnDelete();
            $table->json('name');
            $table->json('description')->nullable();
            $table->json('active_ingredient')->nullable();
            $table->json('brand')->nullable();
            $table->decimal('price', 10, 2);
            $table->decimal('compare_at_price', 10, 2)->nullable();
            $table->string('dosage_form', 30);
            $table->string('target_group', 20);
            $table->boolean('requires_prescription')->default(false);
            $table->boolean('in_stock')->default(true);
            $table->boolean('is_best_seller')->default(false);
            $table->boolean('is_new')->default(false);
            $table->boolean('is_active')->default(true);
            $table->string('image')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['is_active', 'category_id']);
            $table->index(['is_active', 'price']);
            $table->index('is_best_seller');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
