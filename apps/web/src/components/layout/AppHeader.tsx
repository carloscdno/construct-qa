import { Brand } from "./Brand";
import { SystemStatus } from "./SystemStatus";
import type { ApiConnectionStatus } from "./SystemStatus";

interface AppHeaderProps {
  status: ApiConnectionStatus;
  onRefresh: () => void;
  serviceName?: string;
}

export function AppHeader({ status, onRefresh, serviceName }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Brand />
        <SystemStatus
          status={status}
          onRefresh={onRefresh}
          serviceName={serviceName}
        />
      </div>
    </header>
  );
}
