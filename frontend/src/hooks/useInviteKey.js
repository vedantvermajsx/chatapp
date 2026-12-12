import { useCallback, useEffect, useState } from 'react';
import { toast } from '../lib/toast';
import roomService from '../services/room.service';
import inviteKeyStore from '../services/inviteKeyStore';

/**
 * Admin-side lifecycle of a private group's invite key: read the live status,
 * mint a replacement, and hydrate the one-time key this device already holds.
 */
export function useInviteKey({ roomId, groupName, enabled }) {
  const [status, setStatus] = useState({ active: false, expiresAt: null });
  const [issuedKey, setIssuedKey] = useState(() => {
    if (!enabled) return null;
    // The key is handed over once; if this device still has it and it has not
    // expired, show it instead of forcing a regeneration (which would revoke it).
    const stored = inviteKeyStore.get(roomId);
    return stored ? { inviteKey: stored.inviteKey, expiresAt: stored.expiresAt } : null;
  });
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;

    roomService.getInviteKeyStatus(roomId)
      .then((next) => { if (alive && next) setStatus(next); })
      .catch(() => {});

    return () => { alive = false; };
  }, [enabled, roomId]);

  const generate = useCallback(async () => {
    setIsGenerating(true);
    try {
      const res = await roomService.generateInviteKey(roomId);
      if (!res?.inviteKey) throw new Error('no key');

      setIssuedKey({ inviteKey: res.inviteKey, expiresAt: res.expiresAt });
      setStatus({ active: true, expiresAt: res.expiresAt });
      inviteKeyStore.save({ roomId, groupName, inviteKey: res.inviteKey, expiresAt: res.expiresAt });
      toast.success('New invite key generated — any previous key no longer works');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not generate an invite key');
      return false;
    } finally {
      setIsGenerating(false);
    }
  }, [roomId, groupName]);

  const dismiss = useCallback(() => setIssuedKey(null), []);

  return {
    status,
    issuedKey,
    isGenerating,
    generate,
    dismiss,
    isLive: status.active || !!issuedKey,
  };
}
