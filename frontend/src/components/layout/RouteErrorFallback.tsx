import React from 'react';
import ServerErrorPage from '../../pages/errors/ServerErrorPage';

/**
 * `errorElement` of the root route. A data router catches render errors itself (AppErrorBoundary never sees them),
 * so without this the visitor would get React Router's developer error screen instead of the branded 500 page.
 */
export const RouteErrorFallback: React.FC = () => <ServerErrorPage onRetry={() => location.reload()} />;

export default RouteErrorFallback;
