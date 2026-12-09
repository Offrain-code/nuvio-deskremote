import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync, spawn } from 'child_process';
import { KeyName, MouseButton, WindowAction } from '../protocol';
import { InputInjector, InputOutcome } from './input';
import { Win32Bindings } from './win32';

export type LinuxSessionType = 'x11' | 'wayland' | 'unknown';

export interface LinuxCommandRunner {
  run(cmd: string, args: string[], stdin?: string): Promise<{ ok: boolean; stdout: string; stderr: string }>;
  hasBinary(name: string): boolean;
}

const okOutcome: InputOutcome = { ok: true };
const fail = (code: string, message: string): InputOutcome => ({ ok: false, code, message });

export function detectLinuxSession(env: NodeJS.ProcessEnv = process.env): LinuxSessionType {
  const raw = (env.XDG_SESSION_TYPE ?? '').trim().toLowerCase();
  if (raw === 'wayland') return 'wayland';
  if (raw === 'x11') return 'x11';
  if (env.WAYLAND_DISPLAY && env.WAYLAND_DISPLAY.trim().length > 0) return 'wayland';
  if (env.DISPLAY && env.DISPLAY.trim().length > 0) return 'x11';
  return 'unknown';
}

const X11_KEY_MAP: Record<KeyName, string> = {
  Up: 'Up',
  Down: 'Down',
  Left: 'Left',
  Right: 'Right',
  Enter: 'Return',
  Backspace: 'BackSpace',
  Escape: 'Escape',
  Home: 'Home',
  End: 'End',
  Space: 'space',
  K: 'k',
  H: 'h',
  S: 's',
  L: 'l',
  D: 'd',
  C: 'c',
  V: 'v',
  G: 'g',
  Y: 'y',
  U: 'u',
  Z: 'z',
  X: 'x',
  W: 'w',
  Tab: 'Tab',
  A: 'a',
  M: 'm',
  O: 'o',
  E: 'e',
  I: 'i',
  PageUp: 'Page_Up',
  PageDown: 'Page_Down',
  F4: 'F4',
  F5: 'F5',
  F11: 'F11',
  LWin: 'Super_L',
  VolumeMute: 'XF86AudioMute',
  VolumeDown: 'XF86AudioLowerVolume',
  VolumeUp: 'XF86AudioRaiseVolume',
  Delete: 'Delete',
  AltTab: 'alt+Tab',
  WinD: 'super+d',
  WinTab: 'super+Tab',
  WinL: 'super+l',
  AltF4: 'alt+F4',
  CtrlC: 'ctrl+c',
  CtrlV: 'ctrl+v',
  CtrlX: 'ctrl+x',
  CtrlZ: 'ctrl+z',
  CtrlA: 'ctrl+a',
  CtrlW: 'ctrl+w',
  CtrlShiftEsc: 'ctrl+shift+Escape',
};

// Linux input-event-codes.h keycode sequence for ydotool (Wayland)
const EVDEV_KEY_MAP: Record<KeyName, number[]> = {
  Up: [103],
  Down: [108],
  Left: [105],
  Right: [106],
  Enter: [28],
  Backspace: [14],
  Escape: [1],
  Home: [102],
  End: [107],
  Space: [57],
  K: [37],
  H: [35],
  S: [31],
  L: [38],
  D: [32],
  C: [46],
  V: [47],
  G: [34],
  Y: [21],
  U: [22],
  Z: [44],
  X: [45],
  W: [17],
  Tab: [15],
  A: [30],
  M: [50],
  O: [24],
  E: [18],
  I: [23],
  PageUp: [104],
  PageDown: [109],
  F4: [62],
  F5: [63],
  F11: [87],
  LWin: [125],
  VolumeMute: [113],
  VolumeDown: [114],
  VolumeUp: [115],
  Delete: [111],
  AltTab: [56, 15],
  WinD: [125, 32],
  WinTab: [125, 15],
  WinL: [125, 38],
  AltF4: [56, 62],
  CtrlC: [29, 46],
  CtrlV: [29, 47],
  CtrlX: [29, 45],
  CtrlZ: [29, 44],
  CtrlA: [29, 30],
  CtrlW: [29, 17],
  CtrlShiftEsc: [29, 42, 1],
};

export function mapKeyToX11(name: KeyName): string {
  return X11_KEY_MAP[name];
}

export function mapKeyToEvdev(name: KeyName): number[] {
  return EVDEV_KEY_MAP[name];
}

function x11Button(btn: MouseButton): string {
  if (btn === 'right') return '3';
  if (btn === 'middle') return '2';
  return '1';
}

function ydotoolButtonHex(btn: MouseButton, down: boolean): string {
  // ydotool click codes: 0x00=left, 0x01=right, 0x02=middle; 0x40=down, 0x80=up
  const base = btn === 'right' ? 0x01 : btn === 'middle' ? 0x02 : 0x00;
  const flag = down ? 0x40 : 0x80;
  return `0x${(base | flag).toString(16)}`;
}

function createDefaultRunner(): LinuxCommandRunner {
  const binCache = new Map<string, boolean>();
  return {
    hasBinary(name: string): boolean {
      const cached = binCache.get(name);
      if (cached !== undefined) return cached;
      try {
        execFileSync('which', [name], { stdio: 'ignore' });
        binCache.set(name, true);
        return true;
      } catch {
        binCache.set(name, false);
        return false;
      }
    },
    run(cmd: string, args: string[], stdin?: string): Promise<{ ok: boolean; stdout: string; stderr: string }> {
      return new Promise((resolve) => {
        try {
          const child = spawn(cmd, args, { stdio: [stdin !== undefined ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
          let stdout = '';
          let stderr = '';
          child.stdout?.on('data', (d: Buffer) => { stdout += d.toString('utf8'); });
          child.stderr?.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
          child.on('error', (err) => resolve({ ok: false, stdout, stderr: err.message }));
          child.on('close', (code) => resolve({ ok: code === 0, stdout, stderr }));
          if (stdin !== undefined && child.stdin) {
            child.stdin.end(stdin, 'utf8');
          }
        } catch (err) {
          resolve({ ok: false, stdout: '', stderr: (err as Error).message });
        }
      });
    },
  };
}

export class LinuxInputInjector extends InputInjector {
  private readonly session: LinuxSessionType;
  private readonly runner: LinuxCommandRunner;
  private readonly linuxHeldButtons = new Set<MouseButton>();
  private linuxConfiguredExePath: string | null;
  private readonly linuxWindowTitle: string;

  constructor(
    bind: Win32Bindings,
    nuvioWindowTitle: string,
    configuredNuvioExePath?: string | null,
    opts?: { session?: LinuxSessionType; runner?: LinuxCommandRunner },
  ) {
    super(bind, nuvioWindowTitle, configuredNuvioExePath);
    this.linuxWindowTitle = nuvioWindowTitle;
    this.linuxConfiguredExePath = configuredNuvioExePath?.trim() || null;
    this.session = opts?.session ?? detectLinuxSession();
    this.runner = opts?.runner ?? createDefaultRunner();
  }

  override setNuvioExePath(exePath: string | null): void {
    this.linuxConfiguredExePath = exePath?.trim() || null;
    super.setNuvioExePath(exePath);
  }

  override resolveNuvioExePath(): string | null {
    const home = os.homedir();
    const candidates = [
      this.linuxConfiguredExePath ?? '',
      process.env.NUVIO_EXE_PATH?.trim() ?? '',
      path.join(home, '.local', 'bin', 'nuvio'),
      '/usr/local/bin/nuvio',
      '/usr/bin/nuvio',
      '/opt/Nuvio/nuvio',
    ].filter((p, idx, arr) => p.length > 0 && arr.indexOf(p) === idx);
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) return candidate;
      } catch {
        // ignore
      }
    }
    return null;
  }

  private resolveBackend(): 'xdotool' | 'ydotool' | null {
    if (this.session === 'wayland') {
      if (this.runner.hasBinary('ydotool')) return 'ydotool';
      if (this.runner.hasBinary('xdotool')) return 'xdotool';
      return null;
    }
    if (this.runner.hasBinary('xdotool')) return 'xdotool';
    if (this.runner.hasBinary('ydotool')) return 'ydotool';
    return null;
  }

  private missingToolOutcome(): InputOutcome {
    const tool = this.session === 'wayland' ? 'ydotool' : 'xdotool';
    return fail(
      'LINUX_TOOL_MISSING',
      `Linux ${this.session} input requires "${tool}" installed on the host.`,
    );
  }

  override isTextCursorActive(): boolean {
    return false;
  }

  override async injectKey(name: KeyName, _forceForegroundActive = false, repeatCount = 1): Promise<InputOutcome> {
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();
    const times = Math.max(1, Math.min(20, Math.floor(repeatCount)));

    if (backend === 'xdotool') {
      const sym = mapKeyToX11(name);
      const res = await this.runner.run('xdotool', ['key', '--repeat', String(times), '--delay', '12', sym]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool key failed');
    }

    const codes = mapKeyToEvdev(name);
    const args = ['key'];
    for (let i = 0; i < times; i++) {
      for (const code of codes) args.push(`${code}:1`);
      for (let j = codes.length - 1; j >= 0; j--) args.push(`${codes[j]}:0`);
    }
    const res = await this.runner.run('ydotool', args);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool key failed');
  }

  override async typeText(text: string): Promise<InputOutcome> {
    if (!text) return okOutcome;
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();

    if (backend === 'xdotool') {
      const res = await this.runner.run('xdotool', ['type', '--clearmodifiers', '--delay', '0', '--', text]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool type failed');
    }

    const res = await this.runner.run('ydotool', ['type', '--key-delay', '0', '--', text]);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool type failed');
  }

  override async mouseMove(dx: number, dy: number): Promise<InputOutcome> {
    const ix = Math.round(dx);
    const iy = Math.round(dy);
    if (ix === 0 && iy === 0) return okOutcome;
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();

    if (backend === 'xdotool') {
      const res = await this.runner.run('xdotool', ['mousemove_relative', '--', String(ix), String(iy)]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool mousemove_relative failed');
    }

    const res = await this.runner.run('ydotool', ['mousemove', '--', String(ix), String(iy)]);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool mousemove failed');
  }

  override async mouseMoveAbs(
    nx: number,
    ny: number,
    monitorRect: { x: number; y: number; width: number; height: number },
  ): Promise<InputOutcome> {
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
      return fail('BAD_MOUSE_ABS', 'abs.nx and abs.ny must be finite numbers');
    }
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();
    const x = Math.round(monitorRect.x + Math.max(0, Math.min(1, nx)) * Math.max(1, monitorRect.width - 1));
    const y = Math.round(monitorRect.y + Math.max(0, Math.min(1, ny)) * Math.max(1, monitorRect.height - 1));

    if (backend === 'xdotool') {
      const res = await this.runner.run('xdotool', ['mousemove', '--', String(x), String(y)]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool mousemove failed');
    }

    const res = await this.runner.run('ydotool', ['mousemove', '--absolute', '-x', String(x), '-y', String(y)]);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool mousemove --absolute failed');
  }

  override async click(btn: MouseButton, double: boolean): Promise<InputOutcome> {
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();

    if (backend === 'xdotool') {
      const args = double ? ['click', '--repeat', '2', '--delay', '50', x11Button(btn)] : ['click', x11Button(btn)];
      const res = await this.runner.run('xdotool', args);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool click failed');
    }

    const down = ydotoolButtonHex(btn, true);
    const up = ydotoolButtonHex(btn, false);
    const args = double ? ['click', down, up, down, up] : ['click', down, up];
    const res = await this.runner.run('ydotool', args);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool click failed');
  }

  override async mouseHold(btn: MouseButton, down: boolean): Promise<InputOutcome> {
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();

    if (down) this.linuxHeldButtons.add(btn);
    else this.linuxHeldButtons.delete(btn);

    if (backend === 'xdotool') {
      const res = await this.runner.run('xdotool', [down ? 'mousedown' : 'mouseup', x11Button(btn)]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool mouseHold failed');
    }

    const res = await this.runner.run('ydotool', ['click', ydotoolButtonHex(btn, down)]);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool mouseHold failed');
  }

  override releaseHeldMouseButtons(): void {
    if (this.linuxHeldButtons.size === 0) return;
    const held = Array.from(this.linuxHeldButtons);
    this.linuxHeldButtons.clear();
    const backend = this.resolveBackend();
    if (!backend) return;
    for (const btn of held) {
      if (backend === 'xdotool') {
        void this.runner.run('xdotool', ['mouseup', x11Button(btn)]);
      } else {
        void this.runner.run('ydotool', ['click', ydotoolButtonHex(btn, false)]);
      }
    }
  }

  override async scroll(delta: number): Promise<InputOutcome> {
    if (!Number.isFinite(delta) || !delta) return okOutcome;
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();
    const absDelta = Math.abs(delta);
    const rawSteps = absDelta >= 120 ? Math.round(absDelta / 120) : Math.round(absDelta);
    const steps = Math.max(1, Math.min(10, rawSteps || 1));

    if (backend === 'xdotool') {
      const btn = delta > 0 ? '4' : '5';
      const res = await this.runner.run('xdotool', ['click', '--repeat', String(steps), btn]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool scroll failed');
    }

    const wheel = delta > 0 ? String(steps) : String(-steps);
    const res = await this.runner.run('ydotool', ['mousemove', '-w', '--', '0', wheel]);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool scroll failed');
  }

  override async zoom(delta: number): Promise<InputOutcome> {
    if (!delta) return okOutcome;
    const backend = this.resolveBackend();
    if (!backend) return this.missingToolOutcome();

    if (backend === 'xdotool') {
      const key = delta > 0 ? 'ctrl+plus' : 'ctrl+minus';
      const res = await this.runner.run('xdotool', ['key', key]);
      return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'xdotool zoom failed');
    }

    // Ctrl (29) + Equal (13) or Minus (12)
    const key = delta > 0 ? 13 : 12;
    const res = await this.runner.run('ydotool', ['key', '29:1', `${key}:1`, `${key}:0`, '29:0']);
    return res.ok ? okOutcome : fail('LINUX_INPUT_FAILED', res.stderr || 'ydotool zoom failed');
  }

  override async handleWindowAction(action: WindowAction): Promise<InputOutcome> {
    if (action === 'nuvio' || action === 'restart_nuvio') {
      const exe = this.resolveNuvioExePath();
      if (!exe) {
        return fail('NUVIO_EXE_NOT_FOUND', 'Nuvio HTPC executable not found on Linux.');
      }
      if (action === 'restart_nuvio') {
        const listRes = await this.runner.run('pgrep', ['-a', '-f', path.basename(exe)]);
        if (listRes.ok && listRes.stdout) {
          const parentPid = Number(process.env.NUVIO_COMPANION_PARENT_PID);
          const exclude = new Set<number>([process.pid, process.ppid]);
          if (Number.isInteger(parentPid) && parentPid > 0) exclude.add(parentPid);
          const pids = selectNuvioPidsToTerminate(listRes.stdout, exe, exclude);
          if (pids.length > 0) {
            await this.runner.run('kill', ['-TERM', ...pids.map(String)]);
          }
        }
      }
      try {
        const child = spawn(exe, [], { detached: true, stdio: 'ignore' });
        child.on('error', () => {});
        child.unref();
        return okOutcome;
      } catch (err) {
        return fail('LAUNCH_FAILED', `Failed to launch Nuvio: ${(err as Error).message}`);
      }
    }

    if (action === 'mute_toggle') {
      return this.injectKey('VolumeMute');
    }
    if (action === 'lock_pc') {
      const res = await this.runner.run('loginctl', ['lock-session']);
      return res.ok ? okOutcome : this.injectKey('WinL');
    }
    if (action === 'sleep_pc') {
      const res = await this.runner.run('systemctl', ['suspend']);
      return res.ok ? okOutcome : fail('LINUX_POWER_FAILED', res.stderr || 'systemctl suspend failed');
    }
    if (action === 'restart_pc') {
      const res = await this.runner.run('systemctl', ['reboot']);
      return res.ok ? okOutcome : fail('LINUX_POWER_FAILED', res.stderr || 'systemctl reboot failed');
    }
    if (action === 'shutdown_pc') {
      const res = await this.runner.run('systemctl', ['poweroff']);
      return res.ok ? okOutcome : fail('LINUX_POWER_FAILED', res.stderr || 'systemctl poweroff failed');
    }
    if (action === 'suspend_display' || action === 'curtain_on' || action === 'curtain_off') {
      if (this.session === 'x11' && this.runner.hasBinary('xset')) {
        const mode = action === 'curtain_off' ? 'on' : 'off';
        const res = await this.runner.run('xset', ['dpms', 'force', mode]);
        return res.ok ? okOutcome : fail('LINUX_DISPLAY_FAILED', res.stderr || 'xset dpms failed');
      }
      return okOutcome;
    }
    if (action === 'focus') {
      if (this.session === 'x11' && this.runner.hasBinary('xdotool')) {
        const res = await this.runner.run('xdotool', ['search', '--onlyvisible', '--name', this.linuxWindowTitle, 'windowactivate']);
        return res.ok ? okOutcome : fail('NUVIO_NOT_FOUND', 'Nuvio window not found');
      }
      return okOutcome;
    }
    return okOutcome;
  }

  override probeWindow(): { found: boolean; visible: boolean; title: string; detail: string } {
    if (this.session === 'x11' && this.runner.hasBinary('xdotool')) {
      try {
        const out = execFileSync('xdotool', ['search', '--onlyvisible', '--name', this.linuxWindowTitle], {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        if (out.length > 0) {
          return { found: true, visible: true, title: this.linuxWindowTitle, detail: 'x11/xdotool' };
        }
      } catch {
        // window not found
      }
    }
    return {
      found: false,
      visible: false,
      title: '',
      detail: `linux/${this.session}`,
    };
  }
}

export async function setLinuxClipboard(
  text: string,
  opts?: { session?: LinuxSessionType; runner?: LinuxCommandRunner },
): Promise<boolean> {
  const session = opts?.session ?? detectLinuxSession();
  const runner = opts?.runner ?? createDefaultRunner();

  if (session === 'wayland' && runner.hasBinary('wl-copy')) {
    const res = await runner.run('wl-copy', [], text);
    return res.ok;
  }
  if (runner.hasBinary('xclip')) {
    const res = await runner.run('xclip', ['-selection', 'clipboard'], text);
    return res.ok;
  }
  if (runner.hasBinary('xsel')) {
    const res = await runner.run('xsel', ['--clipboard', '--input'], text);
    return res.ok;
  }
  if (runner.hasBinary('wl-copy')) {
    const res = await runner.run('wl-copy', [], text);
    return res.ok;
  }
  return false;
}

export async function getLinuxClipboard(
  maxBytes: number,
  opts?: { session?: LinuxSessionType; runner?: LinuxCommandRunner },
): Promise<string> {
  const session = opts?.session ?? detectLinuxSession();
  const runner = opts?.runner ?? createDefaultRunner();

  let res: { ok: boolean; stdout: string; stderr: string } | null = null;
  if (session === 'wayland' && runner.hasBinary('wl-paste')) {
    res = await runner.run('wl-paste', ['--no-newline']);
  } else if (runner.hasBinary('xclip')) {
    res = await runner.run('xclip', ['-selection', 'clipboard', '-o']);
  } else if (runner.hasBinary('xsel')) {
    res = await runner.run('xsel', ['--clipboard', '--output']);
  } else if (runner.hasBinary('wl-paste')) {
    res = await runner.run('wl-paste', ['--no-newline']);
  }

  if (!res || !res.ok) return '';
  if (Buffer.byteLength(res.stdout, 'utf8') > maxBytes) {
    return Buffer.from(res.stdout, 'utf8').subarray(0, maxBytes).toString('utf8');
  }
  return res.stdout;
}

/**
 * Filters `pgrep -a -f` output to select only PIDs belonging to the Nuvio HTPC executable,
 * excluding Companion Server / Tauri processes and any explicitly excluded PIDs.
 */
export function selectNuvioPidsToTerminate(
  pgrepOutput: string,
  targetExe: string,
  excludePids: Set<number> = new Set(),
): number[] {
  const targetNorm = targetExe.trim().toLowerCase();
  const targetBase = path.basename(targetNorm);
  if (!targetBase) return [];
  const pids: number[] = [];
  for (const rawLine of pgrepOutput.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\d+)\s+(.+)$/.exec(line);
    if (!match) continue;
    const pid = Number(match[1]);
    if (!Number.isInteger(pid) || pid <= 0 || excludePids.has(pid)) continue;
    const cmd = match[2].trim().toLowerCase();
    if (cmd.includes('nuvio-deskremote') || cmd.includes('deskremote-companion')) continue;
    const firstArg = cmd.split(/\s+/)[0] ?? '';
    const firstBase = path.basename(firstArg);
    if (firstArg === targetNorm || firstBase === targetBase) {
      pids.push(pid);
    }
  }
  return pids;
}
