<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_reset_authorizations', function (Blueprint $table): void {
            $table->id();
            $table->string('email')->index();
            $table->char('token_hash', 64)->unique();
            $table->string('purpose', 30);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_reset_authorizations');
    }
};
