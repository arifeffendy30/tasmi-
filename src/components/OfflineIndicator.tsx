import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-40 max-w-xs bg-amber-50 border border-amber-300 text-amber-900 px-3.5 py-2.5 rounded-lg shadow-lg flex items-center gap-2.5 text-xs font-medium"
    >
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
      <span>
        Mode luring aktif. Pencapaian tersimpan di perangkat; koreksi AI &amp; sinkronisasi cloud
        menunggu koneksi internet.
      </span>
    </div>
  );
}
