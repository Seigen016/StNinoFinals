'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAlarmSound } from '@/hooks/use-alarm-sound';
import { formatDateTime } from '@/lib/format-date';
import { AlertTriangle, Volume2 } from 'lucide-react';

export interface SecurityAlert {
  strikes: number;
  occurredAt: string;
  deviceId?: string | null;
}

/**
 * Three unauthorized RFID scans in a row. An alarm sounds until someone clicks
 * "Acknowledge & Dismiss"; Escape, clicking outside, or an X can't close it.
 * Used by Live Attendance, the RFID display page and the RFID display tab.
 */
export function SecurityAlertDialog({ alert, onAcknowledge }: { alert: SecurityAlert | null; onAcknowledge: () => void }) {
  const { blocked, enable } = useAlarmSound(!!alert);
  const keepOpen = (e: Event) => e.preventDefault();

  return (
    <Dialog open={!!alert}>
      <DialogContent
        hideClose
        onEscapeKeyDown={keepOpen}
        onPointerDownOutside={keepOpen}
        onInteractOutside={keepOpen}
        className="max-w-md border-2 border-red-600 bg-gray-900 text-white"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-400 text-xl">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
            SECURITY ALERT
          </DialogTitle>
          <DialogDescription className="text-red-300 font-medium">
            3 consecutive unauthorized RFID scan attempts detected!
          </DialogDescription>
        </DialogHeader>
        {alert && (
          <div className="space-y-4 pt-2">
            <div className="bg-red-950 border border-red-700 rounded-lg p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Attempts</span>
                <span className="font-bold text-red-400">{alert.strikes}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Time</span>
                <span className="text-white">{formatDateTime(alert.occurredAt)}</span>
              </div>
              {alert.deviceId && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Device</span>
                  <span className="text-white">{alert.deviceId}</span>
                </div>
              )}
            </div>
            {blocked && (
              <button
                type="button"
                onClick={enable}
                className="w-full flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-lg border border-red-500 text-red-200 hover:bg-red-950"
              >
                <Volume2 className="w-4 h-4" />
                The browser blocked the alarm sound. Click to turn it on.
              </button>
            )}
            <p className="text-xs text-gray-400">
              This event is logged. Assign this RFID card in the Students or Teachers panel, or investigate the source.
            </p>
            <button
              className="w-full py-2 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg transition-colors"
              onClick={onAcknowledge}
            >
              Acknowledge &amp; Dismiss
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
