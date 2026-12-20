<?php

namespace App\Exceptions;

use App\Exceptions\Orders\OrderRejectedException;
use App\Helpers\ApiResponse;
use App\Support\SafeExceptionContext;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Routing\Exceptions\InvalidSignatureException;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

/**
 * Error contract: every error is the ApiResponse envelope with a stable machine `code`:
 * VALIDATION_ERROR 422 | UNAUTHENTICATED 401 | FORBIDDEN 403 | RESOURCE_NOT_FOUND 404 | METHOD_NOT_ALLOWED 405
 * | TOO_MANY_REQUESTS 429 (+ Retry-After) | SERVER_ERROR 500 | HTTP_<status> for other abort(4xx) calls.
 * ACCOUNT_DISABLED 403: the admin was deactivated or deleted. Clients must clear the session and force-logout
 * (not retry or refresh); raised by the admin.active middleware, login and refresh.
 * OrderRejectedException: 422 (409 IDEMPOTENCY_CONFLICT) with code PRICE_CHANGED | PRODUCTS_UNAVAILABLE | ORDERS_DISABLED | BELOW_MINIMUM
 * and `data` = {code, ...details}.
 */
class ApiExceptionHandler
{
    public function handle(Throwable $e, Request $request): ?Response
    {
        if (! $request->is('api', 'api/*')) {
            return null;
        }

        if ($e instanceof HttpResponseException) {
            return $e->getResponse();
        }

        if ($e instanceof ValidationException) {
            $message = $e->validator?->errors()->first()
                ?? collect($e->errors())->flatten()->first()
                ?? __('api.validation_failed');

            $payload = ApiResponse::sendResponse(422, $message, [], null, 'VALIDATION_ERROR')->getData(true);
            $payload['errors'] = $e->errors();

            return response()->json($payload, 422);
        }

        if ($e instanceof OrderRejectedException) {
            return ApiResponse::sendResponse($e->status, $e->getMessage(), ['code' => $e->errorCode] + $e->payload, null, $e->errorCode);
        }

        if ($e instanceof AuthenticationException) {
            // A deliberate message (e.g. auth.failed) is kept; the framework's default English text is localized.
            $default = (new AuthenticationException)->getMessage();

            return ApiResponse::sendResponse(401, $e->getMessage() !== $default && $e->getMessage() !== '' ? $e->getMessage() : __('api.unauthenticated'), [], null, 'UNAUTHENTICATED');
        }

        if ($e instanceof AccountDisabledException) {
            return ApiResponse::sendResponse(403, $e->getMessage(), [], null, 'ACCOUNT_DISABLED');
        }

        if ($e instanceof AuthorizationException || $e instanceof AccessDeniedHttpException || $e instanceof InvalidSignatureException) {
            return ApiResponse::sendResponse(403, __('auth.forbidden'), [], null, 'FORBIDDEN');
        }

        if ($e instanceof NotFoundHttpException) {
            return ApiResponse::sendResponse(
                404,
                $this->chosenNotFoundMessage($e) ?? __('api.resource_not_found'),
                [],
                null,
                'RESOURCE_NOT_FOUND',
            );
        }

        if ($e instanceof MethodNotAllowedHttpException) {
            return ApiResponse::sendResponse(405, __('api.method_not_allowed'), [], null, 'METHOD_NOT_ALLOWED')
                ->withHeaders($e->getHeaders());
        }

        if ($e instanceof ThrottleRequestsException) {
            return ApiResponse::sendResponse(429, __('api.too_many_requests'), [], null, 'TOO_MANY_REQUESTS')
                ->withHeaders($e->getHeaders());
        }

        // Any other client error keeps its status and headers. Our own HttpException subclasses (App\…, e.g.
        // InvalidResetTokenException) carry a deliberate, already localized message; everything else is raised by the
        // framework/Symfony (413 post too large, 400 bad host, abort(4xx)…) with English text, so the message is
        // localized by status instead.
        if ($e instanceof HttpExceptionInterface && $e->getStatusCode() >= 400 && $e->getStatusCode() < 500) {
            $key = 'api.http_'.$e->getStatusCode();
            $own = str_starts_with($e::class, 'App\\') && $e->getMessage() !== '';

            return ApiResponse::sendResponse(
                $e->getStatusCode(),
                $own ? $e->getMessage() : (Lang::has($key) ? __($key) : __('api.request_failed')),
                [],
                null,
                'HTTP_'.$e->getStatusCode(),
            )->withHeaders($e->getHeaders());
        }

        // No exception message here (it may carry bound values or secrets): the class, codes, SQL with placeholders
        // and the path. The full exception is reported separately (query failures without their message).
        Log::error('Unhandled API exception', SafeExceptionContext::from($e) + ['path' => $request->path()]);

        return ApiResponse::sendResponse(
            500,
            config('app.debug') ? $e->getMessage() : __('api.server_error'),
            [],
            null,
            'SERVER_ERROR',
        );
    }

    /** The message of a deliberate 404, or null for a missing model, an unknown route or an empty message. */
    private function chosenNotFoundMessage(NotFoundHttpException $e): ?string
    {
        $message = trim($e->getMessage());

        if ($message === ''
            || $e->getPrevious() instanceof ModelNotFoundException
            || str_starts_with($message, 'The route ')
            || str_starts_with($message, 'No query results')) {
            return null;
        }

        return $message;
    }
}
