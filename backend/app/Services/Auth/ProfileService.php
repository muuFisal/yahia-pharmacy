<?php

namespace App\Services\Auth;

use App\Models\Admin;
use App\Repositories\Auth\AdminRepository;
use App\Support\EgyptianPhone;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProfileService
{
    public const AVATAR_DIRECTORY = 'avatars/admins';

    public function __construct(
        private readonly AdminRepository $admins,
        private readonly AdminAuthService $auth,
        private readonly SessionRevoker $revoker,
        private readonly ImageManager $images,
    ) {}

    /** E-mail is deliberately not updatable here. @param  array<string, mixed>  $data */
    public function update(Admin $admin, array $data): Admin
    {
        $attributes = array_intersect_key($data, array_flip(['name', 'phone', 'locale']));
        if (array_key_exists('phone', $attributes)) {
            $attributes['phone'] = EgyptianPhone::toE164OrNull($attributes['phone']);
        }

        return $this->admins->update($admin, $attributes);
    }

    /** New file first, DB in a transaction, the OLD file is deleted only after commit (an orphan beats a broken avatar). */
    public function updateAvatar(Admin $admin, UploadedFile $file): Admin
    {
        $old = $admin->avatar;
        $path = $this->images->upload(self::AVATAR_DIRECTORY, $file);

        try {
            $updated = DB::transaction(fn (): Admin => $this->admins->update($admin, ['avatar' => $path]));
        } catch (Throwable $e) {
            $this->images->delete($path);

            throw $e;
        }

        if ($old !== null && $old !== $path) {
            $this->images->delete($old);
        }

        return $updated;
    }

    /**
     * Ends every session of the admin (all devices, access + refresh), then starts a fresh one for this device.
     *
     * @return array{admin: Admin, access_token: string, expires_in: int, refresh: string}
     *
     * @throws ValidationException
     */
    public function changePassword(Admin $admin, string $current, string $new, Request $request): array
    {
        if ($admin->password === null || ! Hash::check($current, $admin->password)) {
            throw ValidationException::withMessages(['current_password' => [__('validation.current_password')]]);
        }

        return DB::transaction(function () use ($admin, $new, $request): array {
            $this->admins->setPassword($admin, $new);
            $this->revoker->revokeAll($admin);

            return $this->auth->issueSession($admin->refresh(), $request);
        });
    }
}
