<?php

namespace App\Http\Controllers\Api\Admin\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Auth\AcceptInvitationRequest;
use App\Http\Responses\AdminSessionResponse;
use App\Services\Staff\InvitationService;
use Illuminate\Http\JsonResponse;

class InvitationController extends Controller
{
    public function __construct(private readonly InvitationService $invitations) {}

    public function accept(AcceptInvitationRequest $request): JsonResponse
    {
        $session = $this->invitations->accept(
            $request->string('email')->toString(),
            $request->string('code')->toString(),
            $request->string('password')->toString(),
            $request,
        );

        return AdminSessionResponse::make($session, __('staff.invitation_accepted'));
    }
}
