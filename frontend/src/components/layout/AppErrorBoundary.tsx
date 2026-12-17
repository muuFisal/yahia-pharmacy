import React, { Component } from 'react';
import ServerErrorPage from '../../pages/errors/ServerErrorPage';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  public state: AppErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[AppErrorBoundary] Uncaught render error:', error, errorInfo);
    }
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return <ServerErrorPage onRetry={() => location.reload()} />;
    }
    return this.props.children;
  }
}

export default AppErrorBoundary;
