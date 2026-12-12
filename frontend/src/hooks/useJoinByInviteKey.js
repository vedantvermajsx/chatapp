import { useCallback, useState } from 'react';
import { toast } from '../lib/toast';
import roomService from '../services/room.service';

const KEY_LENGTH = 8;

const normalizeKeyInput = (raw) =>
  String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, KEY_LENGTH);

/**
 * Member-side join by invite key. Returns the joined room so the caller can
 * decide where to navigate; any failure is surfaced as a toast and resolves to
 * null.
 */
export function useJoinByInviteKey() {
  const [value, setValue] = useState('');
  const [joining, setJoining] = useState(false);

  const change = useCallback((raw) => setValue(normalizeKeyInput(raw)), []);

  const submit = useCallback(async () => {
    if (value.length !== KEY_LENGTH) {
      toast.error(`Enter the ${KEY_LENGTH}-character invite key`);
      return null;
    }

    setJoining(true);
    try {
      const res = await roomService.joinByInviteKey(value);
      const room = res?.room;
      if (!room?._id) throw new Error('Invalid or expired invite key');

      setValue('');
      return room;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invalid or expired invite key');
      return null;
    } finally {
      setJoining(false);
    }
  }, [value]);

  return {
    value,
    setValue: change,
    joining,
    submit,
    canSubmit: value.length === KEY_LENGTH,
  };
}
