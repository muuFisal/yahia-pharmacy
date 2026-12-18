<?php

namespace App\Console\Commands;

use App\Services\System\PermissionSyncService;
use Illuminate\Console\Command;

class SyncPermissionsCommand extends Command
{
    protected $signature = 'permissions:sync';

    protected $description = 'Sync config/permissions.php into the permissions table and the super-admin role';

    public function handle(PermissionSyncService $service): int
    {
        $result = $service->sync(config('permissions'));

        $this->info(sprintf(
            'Permissions synced: total=%d created=%d updated=%d pruned=%d',
            $result['total'], $result['created'], $result['updated'], $result['pruned'],
        ));

        return self::SUCCESS;
    }
}
