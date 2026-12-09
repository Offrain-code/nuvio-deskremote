import { ChildProcess, spawn } from 'node:child_process';
import { AudioAppSession, AudioMixerState, AudioOutputDevice } from '../protocol';

const PS_MIXER_CS = `
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;

public static class NuvioCoreAudio {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  private class MMDeviceEnumerator {}

  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IMMDeviceCollection ppDevices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
  }

  [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IMMDeviceCollection {
    int GetCount(out int pcDevices);
    int Item(int nDevice, out IMMDevice ppDevice);
  }

  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IMMDevice {
    int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    int OpenPropertyStore(int stgmAccess, out IPropertyStore ppProperties);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
  }

  [StructLayout(LayoutKind.Sequential)]
  private struct PROPERTYKEY { public Guid fmtid; public int pid; }

  [StructLayout(LayoutKind.Explicit)]
  private struct PROPVARIANT {
    [FieldOffset(0)] public short vt;
    [FieldOffset(8)] public IntPtr pwszVal;
  }

  [Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IPropertyStore {
    int GetCount(out int cProps);
    int GetAt(int iProp, out PROPERTYKEY pkey);
    int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
  }

  [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IAudioSessionManager2 {
    int GetAudioSessionControl(IntPtr g, int f, IntPtr c);
    int GetSimpleAudioVolume(IntPtr g, int f, IntPtr v);
    int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);
  }

  [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IAudioSessionEnumerator {
    int GetCount(out int SessionCount);
    int GetSession(int SessionCount, out IAudioSessionControl Session);
  }

  [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IAudioSessionControl {
    int GetState(out int state);
    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
  }

  [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IAudioSessionControl2 {
    int GetState(out int state);
    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
    int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
    int GetGroupingParam(out Guid pRetVal);
    int SetGroupingParam(ref Guid Override, ref Guid EventContext);
    int RegisterAudioSessionNotification(IntPtr NewNotifications);
    int UnregisterAudioSessionNotification(IntPtr NewNotifications);
    int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetProcessId(out uint pRetVal);
    int IsSystemSoundsSession();
  }

  [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface ISimpleAudioVolume {
    int SetMasterVolume(float fLevel, ref Guid EventContext);
    int GetMasterVolume(out float pfLevel);
    int SetMute(bool bMute, ref Guid EventContext);
    int GetMute(out bool pbMute);
  }

  [ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
  private class PolicyConfigClient {}

  [Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  private interface IPolicyConfig {
    int GetMixFormat(string a, IntPtr b);
    int GetDeviceFormat(string a, int b, IntPtr c);
    int ResetDeviceFormat(string a);
    int SetDeviceFormat(string a, IntPtr b, IntPtr c);
    int GetProcessingPeriod(string a, int b, IntPtr c, IntPtr d);
    int SetProcessingPeriod(string a, IntPtr b);
    int GetShareMode(string a, IntPtr b);
    int SetShareMode(string a, IntPtr b);
    int GetPropertyValue(string a, IntPtr b, IntPtr c);
    int SetPropertyValue(string a, IntPtr b, IntPtr c);
    int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, int role);
  }

  private static string ReadFriendlyName(IMMDevice dev) {
    try {
      IPropertyStore store;
      dev.OpenPropertyStore(0, out store);
      var key = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
      PROPVARIANT pv;
      store.GetValue(ref key, out pv);
      if (pv.vt == 31 && pv.pwszVal != IntPtr.Zero) {
        return Marshal.PtrToStringUni(pv.pwszVal) ?? "Audio Device";
      }
    } catch {}
    return "Audio Device";
  }

  public static object GetState() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    string defaultId = "";
    IMMDevice defDev = null;
    try {
      enumerator.GetDefaultAudioEndpoint(0, 0, out defDev);
      if (defDev != null) defDev.GetId(out defaultId);
    } catch {}

    var outputs = new List<Dictionary<string, object>>();
    IMMDeviceCollection col;
    enumerator.EnumAudioEndpoints(0, 1, out col);
    int devCount;
    col.GetCount(out devCount);
    for (int i = 0; i < devCount; i++) {
      IMMDevice d;
      col.Item(i, out d);
      string id;
      d.GetId(out id);
      outputs.Add(new Dictionary<string, object> {
        { "id", id ?? "" },
        { "name", ReadFriendlyName(d) },
        { "isDefault", string.Equals(id, defaultId, StringComparison.OrdinalIgnoreCase) }
      });
    }

    var sessions = new List<Dictionary<string, object>>();
    var seenPids = new HashSet<uint>();
    if (defDev != null) {
      object mgrObj;
      var iid = typeof(IAudioSessionManager2).GUID;
      defDev.Activate(ref iid, 23, IntPtr.Zero, out mgrObj);
      var mgr = mgrObj as IAudioSessionManager2;
      if (mgr != null) {
        IAudioSessionEnumerator sEnum;
        mgr.GetSessionEnumerator(out sEnum);
        int sCount;
        sEnum.GetCount(out sCount);
        for (int i = 0; i < sCount; i++) {
          IAudioSessionControl ctrl;
          sEnum.GetSession(i, out ctrl);
          var ctrl2 = ctrl as IAudioSessionControl2;
          var vol = ctrl as ISimpleAudioVolume;
          if (ctrl2 == null || vol == null) continue;
          uint pid;
          ctrl2.GetProcessId(out pid);
          if (pid == 0 || !seenPids.Add(pid)) continue;
          string name = "App " + pid;
          try { name = Process.GetProcessById((int)pid).ProcessName; } catch {}
          float level;
          bool muted;
          vol.GetMasterVolume(out level);
          vol.GetMute(out muted);
          sessions.Add(new Dictionary<string, object> {
            { "pid", (int)pid },
            { "name", name },
            { "volume", (int)Math.Round(level * 100f) },
            { "muted", muted }
          });
        }
      }
    }
    return new Dictionary<string, object> { { "outputs", outputs }, { "sessions", sessions } };
  }

  public static bool SetAppVolume(int targetPid, int volumePct, int muteMode) {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    IMMDevice defDev;
    enumerator.GetDefaultAudioEndpoint(0, 0, out defDev);
    if (defDev == null) return false;
    object mgrObj;
    var iid = typeof(IAudioSessionManager2).GUID;
    defDev.Activate(ref iid, 23, IntPtr.Zero, out mgrObj);
    var mgr = mgrObj as IAudioSessionManager2;
    if (mgr == null) return false;
    IAudioSessionEnumerator sEnum;
    mgr.GetSessionEnumerator(out sEnum);
    int sCount;
    sEnum.GetCount(out sCount);
    bool changed = false;
    var ctx = Guid.Empty;
    for (int i = 0; i < sCount; i++) {
      IAudioSessionControl ctrl;
      sEnum.GetSession(i, out ctrl);
      var ctrl2 = ctrl as IAudioSessionControl2;
      var vol = ctrl as ISimpleAudioVolume;
      if (ctrl2 == null || vol == null) continue;
      uint pid;
      ctrl2.GetProcessId(out pid);
      if ((int)pid != targetPid) continue;
      if (volumePct >= 0) {
        float clamped = Math.Max(0f, Math.Min(1f, volumePct / 100f));
        vol.SetMasterVolume(clamped, ref ctx);
        changed = true;
      }
      if (muteMode == 0 || muteMode == 1) {
        vol.SetMute(muteMode == 1, ref ctx);
        changed = true;
      }
    }
    return changed;
  }

  public static bool SetDefaultOutput(string deviceId) {
    try {
      var policy = (IPolicyConfig)(new PolicyConfigClient());
      policy.SetDefaultEndpoint(deviceId, 0);
      policy.SetDefaultEndpoint(deviceId, 1);
      policy.SetDefaultEndpoint(deviceId, 2);
      return true;
    } catch {
      return false;
    }
  }
}
`;

/** Validates a Windows CoreAudio endpoint ID to prevent shell/script injection. */
export function isValidAudioDeviceId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  return trimmed.length > 0 && trimmed.length <= 128 && /^\{[0-9a-fA-F.\-{}]+\}$/.test(trimmed);
}

const READY_MARKER = '__NUVIO_MIXER_READY__';
const RESULT_PREFIX = '__NUVIO_MIXER_RES__';
const DEFAULT_IDLE_TIMEOUT_MS = 90_000;
const DEFAULT_STARTUP_TIMEOUT_MS = 10_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 4_000;

export interface MixerWorkerOptions {
  idleTimeoutMs?: number;
  startupTimeoutMs?: number;
  requestTimeoutMs?: number;
  spawnWorker?: () => ChildProcess;
}

interface MixerResponseEnvelope {
  id: number;
  ok: boolean;
  data?: unknown;
  error?: string;
}

function buildPersistentWorkerScript(): string {
  return [
    '[Console]::InputEncoding = [System.Text.Encoding]::UTF8',
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    '$OutputEncoding = [System.Text.Encoding]::UTF8',
    `Add-Type -TypeDefinition @'\n${PS_MIXER_CS}\n'@`,
    `[Console]::Out.WriteLine('${READY_MARKER}')`,
    '[Console]::Out.Flush()',
    'while (($line = [Console]::In.ReadLine()) -ne $null) {',
    '  if ([string]::IsNullOrWhiteSpace($line)) { continue }',
    '  $reqId = 0',
    '  try {',
    '    $cmd = $line | ConvertFrom-Json',
    '    $reqId = [int]$cmd.id',
    '    $op = [string]$cmd.op',
    "    if ($op -eq 'getState') {",
    '      $data = [NuvioCoreAudio]::GetState()',
    '      $resp = @{ id = $reqId; ok = $true; data = $data } | ConvertTo-Json -Depth 5 -Compress',
    "    } elseif ($op -eq 'setAppVolume') {",
    '      $res = [NuvioCoreAudio]::SetAppVolume([int]$cmd.pid, [int]$cmd.volume, [int]$cmd.muteMode)',
    '      $resp = @{ id = $reqId; ok = $true; data = [bool]$res } | ConvertTo-Json -Depth 3 -Compress',
    "    } elseif ($op -eq 'setDefaultOutput') {",
    '      $res = [NuvioCoreAudio]::SetDefaultOutput([string]$cmd.deviceId)',
    '      $resp = @{ id = $reqId; ok = $true; data = [bool]$res } | ConvertTo-Json -Depth 3 -Compress',
    '    } else {',
    "      $resp = @{ id = $reqId; ok = $false; error = 'UNKNOWN_OP' } | ConvertTo-Json -Depth 3 -Compress",
    '    }',
    '  } catch {',
    '    $resp = @{ id = $reqId; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Depth 3 -Compress',
    '  }',
    `  [Console]::Out.WriteLine('${RESULT_PREFIX}' + $resp)`,
    '  [Console]::Out.Flush()',
    '}',
  ].join('\n');
}

function defaultSpawnPowerShellWorker(): ChildProcess {
  const encoded = Buffer.from(buildPersistentWorkerScript(), 'utf16le').toString('base64');
  return spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-NoLogo', '-EncodedCommand', encoded],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
  );
}

/**
 * On-demand persistent PowerShell worker that compiles `NuvioCoreAudio` once per session
 * and processes JSON-line commands sequentially, terminating automatically after idle timeout.
 */
export class WindowsAudioMixerWorker {
  private readonly idleTimeoutMs: number;
  private readonly startupTimeoutMs: number;
  private readonly requestTimeoutMs: number;
  private readonly spawnWorker: () => ChildProcess;

  private proc: ChildProcess | null = null;
  private ready = false;
  private stdoutBuf = '';
  private nextId = 1;
  private idleTimer: NodeJS.Timeout | null = null;
  private readyResolvers: Array<{ resolve: () => void; reject: (err: Error) => void }> = [];
  private activePending: {
    id: number;
    resolve: (res: MixerResponseEnvelope) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  } | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(opts: MixerWorkerOptions = {}) {
    this.idleTimeoutMs = opts.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
    this.startupTimeoutMs = opts.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS;
    this.requestTimeoutMs = opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.spawnWorker = opts.spawnWorker ?? defaultSpawnPowerShellWorker;
  }

  public isRunning(): boolean {
    return this.proc !== null && this.proc.exitCode === null && !this.proc.killed;
  }

  public request(payload: Record<string, unknown>): Promise<MixerResponseEnvelope> {
    const run = async (): Promise<MixerResponseEnvelope> => {
      this.clearIdleTimer();
      try {
        await this.ensureStarted();
        return await this.sendSingleRequest(payload);
      } finally {
        this.scheduleIdleShutdown();
      }
    };

    const result = this.queue.then(run, run);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  public dispose(): void {
    this.clearIdleTimer();
    const proc = this.proc;
    this.proc = null;
    this.ready = false;
    this.stdoutBuf = '';
    this.rejectWaiters(new Error('Audio mixer worker disposed'));
    if (proc) {
      try {
        proc.stdin?.end();
      } catch {
        // ignore
      }
      try {
        if (proc.exitCode === null && !proc.killed) {
          proc.kill();
        }
      } catch {
        // ignore
      }
    }
  }

  private ensureStarted(): Promise<void> {
    if (this.proc && this.ready && this.proc.exitCode === null && !this.proc.killed) {
      return Promise.resolve();
    }

    if (!this.proc || this.proc.exitCode !== null || this.proc.killed) {
      this.stdoutBuf = '';
      this.ready = false;
      const proc = this.spawnWorker();
      this.proc = proc;

      proc.stdout?.on('data', (chunk: Buffer | string) => {
        if (this.proc !== proc) return;
        this.handleStdoutChunk(typeof chunk === 'string' ? chunk : chunk.toString('utf8'));
      });

      proc.on('error', (err: Error) => {
        if (this.proc !== proc) return;
        this.handleProcessExit(err);
      });

      proc.on('exit', (code, signal) => {
        if (this.proc !== proc) return;
        this.handleProcessExit(new Error(`Audio mixer worker exited (code=${code}, signal=${signal})`));
      });
    }

    return new Promise<void>((resolve, reject) => {
      if (this.ready) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        this.dispose();
        reject(new Error('Audio mixer worker startup timed out'));
      }, this.startupTimeoutMs);
      timer.unref?.();

      this.readyResolvers.push({
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (err: Error) => {
          clearTimeout(timer);
          reject(err);
        },
      });
    });
  }

  private sendSingleRequest(payload: Record<string, unknown>): Promise<MixerResponseEnvelope> {
    const proc = this.proc;
    if (!proc || !proc.stdin || proc.exitCode !== null || proc.killed) {
      return Promise.reject(new Error('Audio mixer worker is not running'));
    }

    const id = this.nextId++;
    const line = JSON.stringify({ ...payload, id }) + '\n';

    return new Promise<MixerResponseEnvelope>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.activePending?.id === id) {
          this.activePending = null;
          this.dispose();
          reject(new Error('Audio mixer request timed out'));
        }
      }, this.requestTimeoutMs);
      timer.unref?.();

      this.activePending = { id, resolve, reject, timer };
      try {
        proc.stdin!.write(line, 'utf8');
      } catch (err) {
        clearTimeout(timer);
        this.activePending = null;
        this.dispose();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private handleStdoutChunk(text: string): void {
    this.stdoutBuf += text;
    let newlineIdx = this.stdoutBuf.indexOf('\n');
    while (newlineIdx >= 0) {
      const line = this.stdoutBuf.slice(0, newlineIdx).replace(/\r$/, '').trim();
      this.stdoutBuf = this.stdoutBuf.slice(newlineIdx + 1);
      this.handleStdoutLine(line);
      newlineIdx = this.stdoutBuf.indexOf('\n');
    }
  }

  private handleStdoutLine(line: string): void {
    if (!line) return;
    if (line === READY_MARKER) {
      this.ready = true;
      const waiters = this.readyResolvers.splice(0);
      for (const w of waiters) w.resolve();
      return;
    }
    if (!line.startsWith(RESULT_PREFIX)) return;

    const jsonText = line.slice(RESULT_PREFIX.length);
    try {
      const parsed = JSON.parse(jsonText) as MixerResponseEnvelope;
      const pending = this.activePending;
      if (pending && parsed.id === pending.id) {
        clearTimeout(pending.timer);
        this.activePending = null;
        pending.resolve(parsed);
      }
    } catch {
      // Ignore malformed lines; request timeout will recover if needed.
    }
  }

  private handleProcessExit(err: Error): void {
    this.clearIdleTimer();
    this.proc = null;
    this.ready = false;
    this.stdoutBuf = '';
    this.rejectWaiters(err);
  }

  private rejectWaiters(err: Error): void {
    const waiters = this.readyResolvers.splice(0);
    for (const w of waiters) w.reject(err);
    if (this.activePending) {
      clearTimeout(this.activePending.timer);
      const pending = this.activePending;
      this.activePending = null;
      pending.reject(err);
    }
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleShutdown(): void {
    if (!this.proc || this.idleTimeoutMs <= 0) return;
    this.clearIdleTimer();
    this.idleTimer = setTimeout(() => {
      this.dispose();
    }, this.idleTimeoutMs);
    this.idleTimer.unref?.();
  }
}

const defaultWorker = new WindowsAudioMixerWorker();

export function disposeWindowsAudioMixerWorker(): void {
  defaultWorker.dispose();
}

export function parseWindowsAudioMixerState(raw: unknown): AudioMixerState {
  if (!raw || typeof raw !== 'object') return { outputs: [], sessions: [] };
  const parsed = raw as { outputs?: unknown; sessions?: unknown };
  const outputsArr = Array.isArray(parsed.outputs)
    ? parsed.outputs
    : parsed.outputs
      ? [parsed.outputs]
      : [];
  const sessionsArr = Array.isArray(parsed.sessions)
    ? parsed.sessions
    : parsed.sessions
      ? [parsed.sessions]
      : [];
  const outputs: AudioOutputDevice[] = outputsArr
    .map((o) => o as Partial<AudioOutputDevice>)
    .filter((o) => typeof o.id === 'string' && typeof o.name === 'string')
    .map((o) => ({ id: o.id!, name: o.name!, isDefault: Boolean(o.isDefault) }));
  const sessions: AudioAppSession[] = sessionsArr
    .map((s) => s as Partial<AudioAppSession>)
    .filter((s) => typeof s.pid === 'number' && typeof s.name === 'string')
    .map((s) => ({
      pid: Math.trunc(s.pid!),
      name: s.name!,
      volume: Math.max(0, Math.min(100, Math.round(Number(s.volume ?? 100)))),
      muted: Boolean(s.muted),
    }));
  return { outputs, sessions };
}

export async function getWindowsAudioMixerState(): Promise<AudioMixerState> {
  if (process.platform !== 'win32') {
    return { outputs: [], sessions: [] };
  }
  try {
    const res = await defaultWorker.request({ op: 'getState' });
    if (!res.ok) return { outputs: [], sessions: [] };
    return parseWindowsAudioMixerState(res.data);
  } catch {
    return { outputs: [], sessions: [] };
  }
}

export async function setWindowsAppVolume(pid: number, volume?: number, muted?: boolean): Promise<boolean> {
  if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0) return false;
  const volArg = typeof volume === 'number' && Number.isFinite(volume)
    ? Math.max(0, Math.min(100, Math.round(volume)))
    : -1;
  const muteArg = typeof muted === 'boolean' ? (muted ? 1 : 0) : -1;
  try {
    const res = await defaultWorker.request({
      op: 'setAppVolume',
      pid,
      volume: volArg,
      muteMode: muteArg,
    });
    return Boolean(res.ok && res.data);
  } catch {
    return false;
  }
}

export async function setWindowsDefaultAudioOutput(deviceId: string): Promise<boolean> {
  if (process.platform !== 'win32' || !isValidAudioDeviceId(deviceId)) return false;
  try {
    const res = await defaultWorker.request({
      op: 'setDefaultOutput',
      deviceId,
    });
    return Boolean(res.ok && res.data);
  } catch {
    return false;
  }
}
