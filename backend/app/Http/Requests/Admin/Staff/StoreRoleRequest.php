<?php

namespace App\Http\Requests\Admin\Staff;

use App\Traits\HasDynamicTranslations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreRoleRequest extends FormRequest
{
    use HasDynamicTranslations;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return $this->translatableRules('display_name', true, 100)
            + $this->translatableRules('description', false, 500)
            + [
                // Only permissions defined in config/permissions.php can ever be granted.
                'permission_names' => ['required', 'array', 'max:200'],
                'permission_names.*' => ['string', 'distinct', Rule::in(self::configuredPermissionNames())],
            ];
    }

    /** @return list<string> */
    public static function configuredPermissionNames(): array
    {
        $names = [];

        foreach ((array) config('permissions.modules') as $module => $definition) {
            foreach ($definition['actions'] as $action) {
                $names[] = "{$module}.{$action}";
            }
        }

        return $names;
    }
}
