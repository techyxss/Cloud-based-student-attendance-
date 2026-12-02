export function getSafeExternalUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatJoinTime(isoString: string | null | undefined): string {
  if (!isoString) return 'Not joined yet';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatTimeShort(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMinutesOffset(offset: number | null | undefined, graceMinutes = 15): string {
  if (offset === null || offset === undefined) return 'Awaiting join';
  if (offset < 0) return `${Math.abs(offset)}m early`;
  if (offset === 0) return 'On start time';
  if (offset <= graceMinutes) return `+${offset}m (Punctual)`;
  return `+${offset}m Late`;
}
