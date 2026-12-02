import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useUIStore } from '../store/uiStore';

/**
 * Conecta al canal SSE del hogar, refresca Hoy/Historial en cada cambio y
 * publica el estado de la conexión en el store de UI.
 */
export function useSyncStream(householdId: string | undefined): void {
  const queryClient = useQueryClient();
  const setSyncStatus = useUIStore((state) => state.setSyncStatus);

  useEffect(() => {
    if (!householdId) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('connecting');

    const source = new EventSource(`${api.baseUrl}/api/sync/stream`, {
      withCredentials: true,
    });

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['today'] });
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    };

    source.addEventListener('connected', () => setSyncStatus('live'));
    source.addEventListener('routine-toggled', refresh);
    source.onopen = () => setSyncStatus('live');
    source.onerror = () => setSyncStatus('offline');

    return () => {
      source.close();
    };
  }, [householdId, queryClient, setSyncStatus]);
}
