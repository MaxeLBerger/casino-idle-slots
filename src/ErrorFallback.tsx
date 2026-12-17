import { Alert, AlertTitle, AlertDescription } from "./components/ui/alert";
import { GameButton } from "./components/game/GameButton";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import type { FallbackProps } from "react-error-boundary";

export const ErrorFallback = ({ error, resetErrorBoundary }: FallbackProps) => {
  // When encountering an error in the development mode, rethrow it and don't display the boundary.
  // The parent UI will take care of showing a more helpful dialog.
  if (import.meta.env.DEV) throw error;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Alert variant="destructive" className="mb-6">
          <AlertTriangleIcon />
          <AlertTitle>Da ist etwas schiefgelaufen</AlertTitle>
          <AlertDescription>
            In der App ist ein unerwarteter Fehler aufgetreten. Die Details findest du unten.
          </AlertDescription>
        </Alert>
        
        <div className="bg-card border rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-sm text-muted-foreground mb-2">Fehlerdetails:</h3>
          <pre className="text-xs text-destructive bg-muted/50 p-3 rounded border overflow-auto max-h-32">
            {(error as Error).message}
          </pre>
        </div>
        
        <GameButton 
          onClick={resetErrorBoundary} 
          className="w-full"
          variant="outline"
        >
          <RefreshCwIcon />
          Erneut versuchen
        </GameButton>
      </div>
    </div>
  );
}
