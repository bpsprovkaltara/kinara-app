"use client";


/**
 * Modul: Komponen: task-error-boundary.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RefreshCcw } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class TaskErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Task View Error:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-red-50 rounded-xl border border-red-100">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
            <AlertCircle className="h-6 w-6 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-red-900 mb-1">
            Gagal memuat tampilan
          </h3>
          <p className="text-sm text-red-600 max-w-xs mx-auto mb-6">
            Terjadi kesalahan saat memproses data tampilan ini.
          </p>
          <Button
            variant="outline"
            onClick={this.handleReset}
            className="border-red-200 text-red-700 hover:bg-red-100 gap-2"
          >
            <RefreshCcw className="h-4 w-4" />
            Coba Lagi
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
