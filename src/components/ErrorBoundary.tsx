import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, RefreshCw, Home, ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary caught uncaught error]:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-4 bg-background">
          <Card className="max-w-lg w-full ev-surface border-destructive/30 shadow-xl overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-destructive via-amber-500 to-destructive" />
            <CardHeader className="text-center pb-2">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-2">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl font-bold text-foreground">
                {this.props.fallbackTitle || 'Something went wrong displaying this page'}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                The application encountered an unexpected error while rendering this component.
              </p>
            </CardHeader>
            <CardContent className="space-y-4 pt-2">
              {this.state.error && (
                <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/20 font-mono text-[11px] text-destructive overflow-x-auto max-h-32">
                  <div className="font-bold flex items-center gap-1 mb-1">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Error Trace:</span>
                  </div>
                  {this.state.error.message || String(this.state.error)}
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  onClick={this.handleReset}
                  className="flex-1 ev-gradient text-xs font-semibold h-9 gap-1.5 shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Reload & Recover</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={this.handleGoHome}
                  className="flex-1 text-xs font-semibold h-9 gap-1.5 border-border/60"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Back to Dashboard</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
