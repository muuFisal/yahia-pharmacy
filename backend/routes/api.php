<?php

use App\Enums\SettingGroup;
use App\Http\Controllers\Api\Admin\Auth\AuthController;
use App\Http\Controllers\Api\Admin\Auth\InvitationController;
use App\Http\Controllers\Api\Admin\Auth\PasswordResetController;
use App\Http\Controllers\Api\Admin\Auth\ProfileController;
use App\Http\Controllers\Api\Admin\Catalog\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\Catalog\ProductController as AdminProductController;
use App\Http\Controllers\Api\Admin\Catalog\ProductImageController as AdminProductImageController;
use App\Http\Controllers\Api\Admin\Content\FaqCategoryController;
use App\Http\Controllers\Api\Admin\Content\FaqController;
use App\Http\Controllers\Api\Admin\Content\PageController as AdminPageController;
use App\Http\Controllers\Api\Admin\Customers\CustomerController as AdminCustomerController;
use App\Http\Controllers\Api\Admin\Orders\OrderController as AdminOrderController;
use App\Http\Controllers\Api\Admin\Orders\OrderStatusController as AdminOrderStatusController;
use App\Http\Controllers\Api\Admin\Settings\SettingController;
use App\Http\Controllers\Api\Admin\Staff\PermissionController;
use App\Http\Controllers\Api\Admin\Staff\RoleController;
use App\Http\Controllers\Api\Admin\Staff\StaffController;
use App\Http\Controllers\Api\Storefront\CatalogFacetsController;
use App\Http\Controllers\Api\Storefront\CategoryController as StorefrontCategoryController;
use App\Http\Controllers\Api\Storefront\FaqController as StorefrontFaqController;
use App\Http\Controllers\Api\Storefront\OrderController as StorefrontOrderController;
use App\Http\Controllers\Api\Storefront\PageController as StorefrontPageController;
use App\Http\Controllers\Api\Storefront\ProductController as StorefrontProductController;
use App\Http\Controllers\Api\Storefront\StorefrontSettingsController;
use App\Http\Controllers\Api\System\EnumController;
use App\Http\Controllers\Api\System\HealthController;
use App\Http\Controllers\Api\System\LanguageController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class)->middleware('throttle:system-read');

    Route::prefix('system')->group(function (): void {
        // Read by every storefront load (og:locale / hreflang): same per-IP budget as the other storefront reads
        // (sized for shared mobile IPs), not the tighter system bucket.
        Route::get('languages', [LanguageController::class, 'index'])->middleware('throttle:storefront-read');
        Route::get('enums/{name}', [EnumController::class, 'show'])->middleware('throttle:system-read');
    });

    // Public storefront reads, per IP: list/search/content share `storefront-read`; product details (opened one by one
    // and re-read for every cart line) have the larger `storefront-product` bucket. ETag revalidation on every read:
    // settings always revalidate, the rest may be reused for 60 s.
    Route::prefix('storefront')->group(function (): void {
        Route::get('products/{slug}', [StorefrontProductController::class, 'show'])->where('slug', '[a-z0-9-]+')
            ->middleware(['throttle:storefront-product', 'storefront.cache:60']);

        Route::middleware('throttle:storefront-read')->group(function (): void {
            Route::get('settings', StorefrontSettingsController::class)->middleware('storefront.cache:0');

            Route::middleware('storefront.cache:60')->group(function (): void {
                Route::get('faqs', [StorefrontFaqController::class, 'index']);
                Route::get('categories', [StorefrontCategoryController::class, 'index']);
                Route::get('categories/{slug}', [StorefrontCategoryController::class, 'show'])->where('slug', '[a-z0-9-]+');
                Route::get('products', [StorefrontProductController::class, 'index']);
                Route::get('catalog/facets', CatalogFacetsController::class);
                Route::get('pages', [StorefrontPageController::class, 'index']);
                Route::get('pages/{slug}', [StorefrontPageController::class, 'show'])->where('slug', '[a-z0-9-]+');
            });
        });
    });
    Route::post('storefront/orders', [StorefrontOrderController::class, 'store'])->middleware('throttle:storefront-orders');

    // Public admin auth endpoints. Anything else under admin/ MUST live in the group below
    // (enforced by tests/Feature/Admin/RouteSecurityTest).
    Route::prefix('admin/auth')->group(function (): void {
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:admin-login');
        Route::post('refresh', [AuthController::class, 'refresh'])->middleware('throttle:admin-refresh');
        Route::post('logout', [AuthController::class, 'logout'])->middleware('throttle:admin-refresh');

        Route::middleware('throttle:admin-password')->group(function (): void {
            Route::post('forgot-password', [PasswordResetController::class, 'request']);
            Route::post('resend-otp', [PasswordResetController::class, 'request']);
            Route::post('verify-otp', [PasswordResetController::class, 'verify']);
            Route::post('reset-password', [PasswordResetController::class, 'reset']);
            Route::post('accept-invitation', [InvitationController::class, 'accept']);
        });
    });

    Route::prefix('admin')->middleware(['auth:admin', 'admin.active', 'throttle:admin-api'])->group(function (): void {
        Route::prefix('auth')->group(function (): void {
            Route::get('me', [AuthController::class, 'me']);
            Route::put('profile', [ProfileController::class, 'update']);
            Route::post('profile/avatar', [ProfileController::class, 'avatar']);
            Route::post('change-password', [ProfileController::class, 'changePassword'])->middleware('throttle:admin-change-password');
        });

        Route::prefix('staff')->whereNumber('id')->group(function (): void {
            Route::get('/', [StaffController::class, 'index'])->middleware('permission:staff.staff.list');
            Route::post('/', [StaffController::class, 'store'])->middleware('permission:staff.staff.create');
            Route::get('{id}', [StaffController::class, 'show'])->middleware('permission:staff.staff.view');
            Route::put('{id}', [StaffController::class, 'update'])->middleware('permission:staff.staff.update');
            Route::delete('{id}', [StaffController::class, 'destroy'])->middleware('permission:staff.staff.delete');
            Route::post('{id}/restore', [StaffController::class, 'restore'])->middleware('permission:staff.staff.restore');
            Route::delete('{id}/force', [StaffController::class, 'forceDestroy'])->middleware('permission:staff.staff.force_delete');
            Route::post('{id}/resend-invitation', [StaffController::class, 'resendInvitation'])->middleware('permission:staff.staff.update');
        });

        Route::prefix('roles')->whereNumber('id')->group(function (): void {
            Route::get('/', [RoleController::class, 'index'])->middleware('permission:staff.roles.list');
            Route::post('/', [RoleController::class, 'store'])->middleware('permission:staff.roles.create');
            Route::get('{id}', [RoleController::class, 'show'])->middleware('permission:staff.roles.view');
            Route::put('{id}', [RoleController::class, 'update'])->middleware('permission:staff.roles.update');
            Route::delete('{id}', [RoleController::class, 'destroy'])->middleware('permission:staff.roles.delete');
            Route::post('{id}/restore', [RoleController::class, 'restore'])->middleware('permission:staff.roles.restore');
            Route::delete('{id}/force', [RoleController::class, 'forceDestroy'])->middleware('permission:staff.roles.force_delete');
        });

        Route::prefix('content/pages')->whereNumber('id')->group(function (): void {
            Route::get('/', [AdminPageController::class, 'index'])->middleware('permission:content.pages.list');
            Route::post('/', [AdminPageController::class, 'store'])->middleware('permission:content.pages.create');
            Route::get('{id}', [AdminPageController::class, 'show'])->middleware('permission:content.pages.view');
            // POST (not PUT) so the update can carry the multipart og_image upload.
            Route::post('{id}', [AdminPageController::class, 'update'])->middleware('permission:content.pages.update');
            Route::delete('{id}', [AdminPageController::class, 'destroy'])->middleware('permission:content.pages.delete');
            Route::post('{id}/restore', [AdminPageController::class, 'restore'])->middleware('permission:content.pages.restore');
            Route::delete('{id}/force', [AdminPageController::class, 'forceDestroy'])->middleware('permission:content.pages.force_delete');
        });

        Route::prefix('content/faq-categories')->whereNumber('id')->group(function (): void {
            // Static segment first, so it can never be captured by '{id}'.
            Route::post('reorder', [FaqCategoryController::class, 'reorder'])->middleware('permission:content.faq_categories.update');
            Route::get('/', [FaqCategoryController::class, 'index'])->middleware('permission:content.faq_categories.list');
            Route::post('/', [FaqCategoryController::class, 'store'])->middleware('permission:content.faq_categories.create');
            Route::get('{id}', [FaqCategoryController::class, 'show'])->middleware('permission:content.faq_categories.view');
            Route::put('{id}', [FaqCategoryController::class, 'update'])->middleware('permission:content.faq_categories.update');
            Route::delete('{id}', [FaqCategoryController::class, 'destroy'])->middleware('permission:content.faq_categories.delete');
            Route::post('{id}/restore', [FaqCategoryController::class, 'restore'])->middleware('permission:content.faq_categories.restore');
            Route::delete('{id}/force', [FaqCategoryController::class, 'forceDestroy'])->middleware('permission:content.faq_categories.force_delete');
        });

        Route::prefix('content/faqs')->whereNumber('id')->group(function (): void {
            // Static segment first, so it can never be captured by '{id}'.
            Route::post('reorder', [FaqController::class, 'reorder'])->middleware('permission:content.faqs.update');
            Route::get('/', [FaqController::class, 'index'])->middleware('permission:content.faqs.list');
            Route::post('/', [FaqController::class, 'store'])->middleware('permission:content.faqs.create');
            Route::get('{id}', [FaqController::class, 'show'])->middleware('permission:content.faqs.view');
            Route::put('{id}', [FaqController::class, 'update'])->middleware('permission:content.faqs.update');
            Route::delete('{id}', [FaqController::class, 'destroy'])->middleware('permission:content.faqs.delete');
            Route::post('{id}/restore', [FaqController::class, 'restore'])->middleware('permission:content.faqs.restore');
            Route::delete('{id}/force', [FaqController::class, 'forceDestroy'])->middleware('permission:content.faqs.force_delete');
        });

        // Orders are financial records: there is deliberately NO delete route (cancelling replaces deletion).
        Route::prefix('orders')->whereNumber('id')->group(function (): void {
            // Static segments first, so they can never be captured by '{id}'.
            Route::get('metrics', [AdminOrderController::class, 'metrics'])->middleware('permission:orders.orders.view_stats');
            Route::get('new-count', [AdminOrderController::class, 'newCount'])->middleware('permission:orders.orders.list');
            Route::get('/', [AdminOrderController::class, 'index'])->middleware('permission:orders.orders.list');
            Route::post('/', [AdminOrderController::class, 'store'])->middleware('permission:orders.orders.create');
            Route::get('{id}', [AdminOrderController::class, 'show'])->middleware('permission:orders.orders.view');
            Route::put('{id}', [AdminOrderController::class, 'update'])->middleware('permission:orders.orders.update');
            Route::post('{id}/confirm', [AdminOrderStatusController::class, 'confirm'])->middleware('permission:orders.orders.confirm');
            Route::post('{id}/deliver', [AdminOrderStatusController::class, 'deliver'])->middleware('permission:orders.orders.deliver');
            Route::post('{id}/cancel', [AdminOrderStatusController::class, 'cancel'])->middleware('permission:orders.orders.cancel');
        });

        Route::prefix('customers')->whereNumber('id')->group(function (): void {
            Route::get('/', [AdminCustomerController::class, 'index'])->middleware('permission:customers.customers.list');
            Route::get('{id}', [AdminCustomerController::class, 'show'])->middleware('permission:customers.customers.view');
        });

        Route::prefix('catalog/categories')->whereNumber('id')->group(function (): void {
            // Static segment first, so it can never be captured by '{id}'.
            Route::post('reorder', [AdminCategoryController::class, 'reorder'])->middleware('permission:catalog.categories.update');
            Route::get('/', [AdminCategoryController::class, 'index'])->middleware('permission:catalog.categories.list|catalog.products.create|catalog.products.update');
            Route::post('/', [AdminCategoryController::class, 'store'])->middleware('permission:catalog.categories.create');
            Route::get('{id}', [AdminCategoryController::class, 'show'])->middleware('permission:catalog.categories.view');
            // POST (not PUT) so the update can carry the multipart image upload.
            Route::post('{id}', [AdminCategoryController::class, 'update'])->middleware('permission:catalog.categories.update');
            Route::delete('{id}', [AdminCategoryController::class, 'destroy'])->middleware('permission:catalog.categories.delete');
            Route::post('{id}/restore', [AdminCategoryController::class, 'restore'])->middleware('permission:catalog.categories.restore');
            Route::delete('{id}/force', [AdminCategoryController::class, 'forceDestroy'])->middleware('permission:catalog.categories.force_delete');
        });

        Route::prefix('catalog/products')->whereNumber(['id', 'imageId'])->group(function (): void {
            // Static segment first, so it can never be captured by '{id}'.
            Route::get('metrics', [AdminProductController::class, 'metrics'])->middleware('permission:catalog.products.view_stats');
            Route::get('/', [AdminProductController::class, 'index'])->middleware('permission:catalog.products.list');
            Route::post('/', [AdminProductController::class, 'store'])->middleware('permission:catalog.products.create');
            Route::get('{id}', [AdminProductController::class, 'show'])->middleware('permission:catalog.products.view');
            // POST (not PUT) so the update can carry the multipart image upload.
            Route::post('{id}', [AdminProductController::class, 'update'])->middleware('permission:catalog.products.update');
            Route::delete('{id}', [AdminProductController::class, 'destroy'])->middleware('permission:catalog.products.delete');
            Route::post('{id}/restore', [AdminProductController::class, 'restore'])->middleware('permission:catalog.products.restore');
            Route::delete('{id}/force', [AdminProductController::class, 'forceDestroy'])->middleware('permission:catalog.products.force_delete');
            // Gallery: changing it is changing the product.
            Route::post('{id}/images', [AdminProductImageController::class, 'store'])->middleware('permission:catalog.products.update');
            Route::post('{id}/images/reorder', [AdminProductImageController::class, 'reorder'])->middleware('permission:catalog.products.update');
            Route::delete('{id}/images/{imageId}', [AdminProductImageController::class, 'destroy'])->middleware('permission:catalog.products.update');
        });

        // One literal route per group (an unknown group is a plain 404) so each carries its own permission.
        foreach (SettingGroup::cases() as $group) {
            Route::get("settings/{$group->value}", [SettingController::class, 'show'])
                ->defaults('group', $group->value)
                ->middleware("permission:settings.{$group->value}.view");
            Route::post("settings/{$group->value}", [SettingController::class, 'update'])
                ->defaults('group', $group->value)
                ->middleware("permission:settings.{$group->value}.update");
        }

        Route::get('permissions', [PermissionController::class, 'index'])
            ->middleware('permission:staff.roles.view|staff.roles.create|staff.roles.update');
    });
});
