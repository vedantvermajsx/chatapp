import { useCallback, useState } from 'react';
import inviteKeyStore from '../services/inviteKeyStore';

/**
 * The key returned when a private group is first created. Persisting it here
 * keeps storage access out of the sidebar component.
 */
export function useCreatedInviteKey() {
  const [info, setInfo] = useState(null);

  const show = useCallback(({ roomId, groupName, inviteKey, expiresAt }) => {
    if (!roomId || !inviteKey || !expiresAt) return;
    inviteKeyStore.save({ roomId, groupName, inviteKey, expiresAt });
    setInfo({ roomId, groupName, inviteKey, expiresAt });
  }, []);

  const dismiss = useCallback(() => setInfo(null), []);

  return { info, show, dismiss };
}
