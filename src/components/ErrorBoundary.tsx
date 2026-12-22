import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@lenso/ui";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Ein unerwarteter Fehler ist aufgetreten.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("FORM ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center bg-[var(--form-surface-0)] text-[var(--form-ink-primary)]">
          <h2 className="text-xl font-semibold tracking-tight">Etwas ist schiefgelaufen</h2>
          <p className="mt-2 max-w-md text-sm text-[var(--form-ink-secondary)]">
            Deine lokal zwischengespeicherten Daten bleiben geschützt. Du kannst die Ansicht neu laden.
          </p>
          <div className="mt-5">
            <Button
              variant="prominent"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.reload();
              }}
            >
              Neu laden
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
