<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            LanguageSeeder::class,
            RoleSeeder::class,
            AdminSeeder::class,
            SettingSeeder::class,
            PageSeeder::class,
            FaqSeeder::class,
            NumberSequenceSeeder::class,
        ]);

        // Demo catalog, customers and orders: never seeded in production.
        if (! app()->isProduction()) {
            $this->call([
                CategorySeeder::class,
                ProductSeeder::class,
                CustomerSeeder::class,
                OrderSeeder::class,
            ]);
        }
    }
}
