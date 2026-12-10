import {
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

export type ApiConnectionStatus = "checking" | "connected" | "unavailable";

interface SystemStatusProps {
  status: ApiConnectionStatus;
  onRefresh: () => void;
  serviceName?: string;
}

const STATUS_LABELS: Record<ApiConnectionStatus, string> = {
  checking: "API checking",
  connected: "API connected",
  unavailable: "API unavailable",
};

export function SystemStatus({
  status,
  onRefresh,
  serviceName,
}: SystemStatusProps) {
  const isChecking = status === "checking";
  const buttonLabel = status === "unavailable" ? "Retry" : "Refresh";
  const buttonAriaLabel =
    status === "unavailable"
      ? "Retry API connection check"
      : "Refresh API connection status";

  return (
    <div className="system-status">
      <span
        className={`status-indicator status-indicator--${status}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        title={
          status === "connected" && serviceName
            ? `Connected to ${serviceName}`
            : undefined
        }
      >
        {status === "checking" && (
          <LoaderCircle
            className="status-icon status-icon--spin"
            size={15}
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
        {status === "connected" && (
          <CircleCheck
            className="status-icon"
            size={15}
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
        {status === "unavailable" && (
          <CircleAlert
            className="status-icon"
            size={15}
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
        <span>{STATUS_LABELS[status]}</span>
      </span>

      <button
        type="button"
        className="status-refresh-button"
        onClick={onRefresh}
        disabled={isChecking}
        aria-label={buttonAriaLabel}
      >
        <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>
    </div>
  );
}
