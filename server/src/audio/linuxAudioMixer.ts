import { execFile } from 'node:child_process';
import { AudioAppSession, AudioMixerState, AudioOutputDevice } from '../protocol';

function runPactl(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('pactl', args, { timeout: 4000, maxBuffer: 512 * 1024 }, (err, stdout) => {
      if (err) return reject(err);
      resolve(stdout.trim());
    });
  });
}

export function isValidLinuxSinkName(id: string): boolean {
  return /^[A-Za-z0-9._:@\-]+$/.test(id) && id.length > 0 && id.length <= 256;
}

export function parsePactlSinksJson(rawJson: string, defaultSinkName: string): AudioOutputDevice[] {
  try {
    const parsed = JSON.parse(rawJson) as Array<{ name?: unknown; description?: unknown }>;
    if (!Array.isArray(parsed)) return [];
    const def = defaultSinkName.trim();
    return parsed
      .filter((s) => typeof s.name === 'string' && s.name.length > 0)
      .map((s) => ({
        id: s.name as string,
        name: typeof s.description === 'string' && s.description.trim() ? s.description.trim() : (s.name as string),
        isDefault: s.name === def,
      }));
  } catch {
    return [];
  }
}

interface PactlSinkInputEntry {
  index?: unknown;
  mute?: unknown;
  volume?: Record<string, { value_percent?: unknown }>;
  properties?: Record<string, unknown>;
}

export function parsePactlSinkInputsJson(rawJson: string): Array<AudioAppSession & { sinkInputIndex: number }> {
  try {
    const parsed = JSON.parse(rawJson) as PactlSinkInputEntry[];
    if (!Array.isArray(parsed)) return [];
    const out: Array<AudioAppSession & { sinkInputIndex: number }> = [];
    for (const item of parsed) {
      const idx = Number(item.index);
      const props = item.properties ?? {};
      const pid = Number(props['application.process.id']);
      if (!Number.isInteger(idx) || !Number.isInteger(pid) || pid <= 0) continue;
      const name = String(
        props['application.name'] ?? props['application.process.binary'] ?? `PID ${pid}`,
      ).trim();
      let vol = 100;
      if (item.volume && typeof item.volume === 'object') {
        const firstChannel = Object.values(item.volume)[0];
        const pctStr = typeof firstChannel?.value_percent === 'string' ? firstChannel.value_percent : '';
        const m = /(\d+)\s*%/.exec(pctStr);
        if (m) vol = Math.max(0, Math.min(100, Number(m[1])));
      }
      out.push({
        sinkInputIndex: idx,
        pid,
        name: name || `PID ${pid}`,
        volume: vol,
        muted: Boolean(item.mute),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function getLinuxAudioMixerState(): Promise<AudioMixerState> {
  if (process.platform !== 'linux') {
    return { outputs: [], sessions: [] };
  }
  try {
    const [sinksJson, defaultSink, inputsJson] = await Promise.all([
      runPactl(['-f', 'json', 'list', 'sinks']).catch(() => '[]'),
      runPactl(['get-default-sink']).catch(() => ''),
      runPactl(['-f', 'json', 'list', 'sink-inputs']).catch(() => '[]'),
    ]);
    const outputs = parsePactlSinksJson(sinksJson, defaultSink);
    const sessions: AudioAppSession[] = parsePactlSinkInputsJson(inputsJson).map(
      ({ pid, name, volume, muted }) => ({ pid, name, volume, muted }),
    );
    return { outputs, sessions };
  } catch {
    return { outputs: [], sessions: [] };
  }
}

export async function setLinuxAppVolume(pid: number, volume?: number, muted?: boolean): Promise<boolean> {
  if (process.platform !== 'linux' || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    const inputsJson = await runPactl(['-f', 'json', 'list', 'sink-inputs']);
    const matches = parsePactlSinkInputsJson(inputsJson).filter((s) => s.pid === pid);
    if (matches.length === 0) return false;
    for (const m of matches) {
      if (typeof volume === 'number' && Number.isFinite(volume)) {
        const clamped = Math.max(0, Math.min(100, Math.round(volume)));
        await runPactl(['set-sink-input-volume', String(m.sinkInputIndex), `${clamped}%`]);
      }
      if (typeof muted === 'boolean') {
        await runPactl(['set-sink-input-mute', String(m.sinkInputIndex), muted ? '1' : '0']);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function setLinuxDefaultAudioOutput(deviceId: string): Promise<boolean> {
  if (process.platform !== 'linux' || !isValidLinuxSinkName(deviceId)) return false;
  try {
    await runPactl(['set-default-sink', deviceId]);
    return true;
  } catch {
    return false;
  }
}
