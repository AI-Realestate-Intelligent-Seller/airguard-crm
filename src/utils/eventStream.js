import { basePath } from '@/service/constants';

/**
 * Read a server-sent-events stream with fetch (EventSource can't send an Authorization header).
 * Calls onEvent(name, data) per event. Resolves when the server ends the stream; rejects with
 * { status } for HTTP errors (401 → refresh the token and reconnect; 204 → live updates are off).
 */
export async function readEventStream(path, { token, signal, onEvent }) {
  const res = await fetch(`${basePath}${path}`, {
    headers: { Accept: 'text/event-stream', ...(token && { Authorization: `Bearer ${token}` }) },
    signal,
    cache: 'no-store',
  });
  if (res.status === 204) throw Object.assign(new Error('Live updates are off'), { status: 204 });
  if (!res.ok || !res.body) throw Object.assign(new Error(`Stream failed (${res.status})`), { status: res.status });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      let event = 'message';
      const data = [];
      block.split('\n').forEach((line) => {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
      });
      if (data.length) {
        try {
          onEvent(event, JSON.parse(data.join('\n')));
        } catch {
          // ignore a malformed event
        }
      }
    }
  }
}
