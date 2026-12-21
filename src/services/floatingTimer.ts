// Document Picture-in-Picture floating always-on-top mini timer for desktop Chromium

interface DocumentPictureInPictureAPI {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  window: Window | null;
}

function getDocPiP(): DocumentPictureInPictureAPI | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { documentPictureInPicture?: DocumentPictureInPictureAPI })
    .documentPictureInPicture;
  if (!api || typeof api.requestWindow !== 'function') return null;
  return api;
}

export function isFloatingTimerSupported(): boolean {
  return getDocPiP() !== null;
}

export interface FloatingTimerState {
  taskId: string;
  sessionId: string;
  taskTitle: string;
  timeText: string;
  status: 'running' | 'paused' | 'expired';
  progressPercent: number;
}

export interface FloatingTimerHandlers {
  onPause: (sessionId: string) => void;
  onResume: (taskId: string) => void;
  onExtend5: (sessionId: string) => void;
  onFinish: (taskId: string) => void;
  onFocusApp: () => void;
  onClosed: () => void;
}

let activePipWindow: Window | null = null;
let currentStateRef: FloatingTimerState | null = null;
let currentHandlersRef: FloatingTimerHandlers | null = null;

function renderFloatingMarkup(doc: Document, state: FloatingTimerState): void {
  const titleEl = doc.getElementById('pip-task-title');
  const timeEl = doc.getElementById('pip-time');
  const statusEl = doc.getElementById('pip-status');
  const fillEl = doc.getElementById('pip-progress-fill');
  const toggleBtn = doc.getElementById('pip-toggle-btn');

  if (titleEl) titleEl.textContent = state.taskTitle;
  if (timeEl) {
    timeEl.textContent = state.status === 'expired' ? '00:00' : state.timeText;
    timeEl.style.color = state.status === 'expired' ? '#fb923c' : '#ffffff';
  }
  if (statusEl) {
    statusEl.textContent =
      state.status === 'running'
        ? 'Focusing'
        : state.status === 'paused'
        ? 'Paused'
        : 'Time ended';
    statusEl.style.color =
      state.status === 'running'
        ? '#34d399'
        : state.status === 'expired'
        ? '#fb923c'
        : '#a3a3a3';
  }
  if (fillEl) {
    fillEl.style.width = `${Math.min(100, Math.max(0, state.progressPercent))}%`;
    fillEl.style.background = state.status === 'expired' ? '#f97316' : '#ffffff';
  }
  if (toggleBtn) {
    if (state.status === 'expired') {
      toggleBtn.style.display = 'none';
    } else {
      toggleBtn.style.display = 'inline-flex';
      toggleBtn.textContent = state.status === 'running' ? 'Pause' : 'Resume';
    }
  }
}

export async function openFloatingTimer(
  initialState: FloatingTimerState,
  handlers: FloatingTimerHandlers
): Promise<boolean> {
  const api = getDocPiP();
  if (!api) return false;

  currentStateRef = initialState;
  currentHandlersRef = handlers;

  if (activePipWindow && !activePipWindow.closed) {
    renderFloatingMarkup(activePipWindow.document, initialState);
    try {
      activePipWindow.focus();
    } catch {
      // Ignore focus errors
    }
    return true;
  }

  try {
    const pipWin = await api.requestWindow({ width: 320, height: 176 });
    activePipWindow = pipWin;

    const doc = pipWin.document;
    doc.title = 'Parky Timer';

    const style = doc.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 100%;
        height: 100%;
        background: #111111;
        color: #ffffff;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        overflow: hidden;
        user-select: none;
      }
      .shell {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
        padding: 14px 16px;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .title {
        font-size: 12px;
        font-weight: 500;
        color: #e5e5e5;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
      }
      .status {
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }
      .clock-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .clock {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
        font-size: 38px;
        font-weight: 600;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }
      .back-btn {
        background: transparent;
        border: 1px solid #2e2e2e;
        color: #a3a3a3;
        font-size: 11px;
        font-weight: 500;
        padding: 5px 9px;
        border-radius: 7px;
        cursor: pointer;
        white-space: nowrap;
      }
      .back-btn:hover { color: #ffffff; border-color: #666666; }
      .track {
        width: 100%;
        height: 3px;
        background: #262626;
        border-radius: 999px;
        overflow: hidden;
      }
      .fill {
        height: 100%;
        background: #ffffff;
        transition: width 300ms linear;
      }
      .actions {
        display: flex;
        gap: 6px;
      }
      button.act {
        flex: 1;
        height: 32px;
        border-radius: 8px;
        border: 1px solid #2e2e2e;
        background: #1c1c1c;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 140ms ease, border-color 140ms ease;
      }
      button.act:hover { background: #2a2a2a; border-color: #525252; }
      button.act.primary {
        background: #ffffff;
        color: #111111;
        border-color: #ffffff;
      }
      button.act.primary:hover { background: #e5e5e5; }
      button.act.finish {
        background: #059669;
        color: #ffffff;
        border-color: #059669;
      }
      button.act.finish:hover { background: #10b981; }
    `;
    doc.head.appendChild(style);

    const shell = doc.createElement('div');
    shell.className = 'shell';
    shell.innerHTML = `
      <div class="top">
        <span id="pip-task-title" class="title"></span>
        <span id="pip-status" class="status"></span>
      </div>
      <div class="clock-row">
        <span id="pip-time" class="clock">00:00</span>
        <button id="pip-open-btn" type="button" class="back-btn">Open app</button>
      </div>
      <div class="track">
        <div id="pip-progress-fill" class="fill"></div>
      </div>
      <div class="actions">
        <button id="pip-toggle-btn" type="button" class="act primary">Pause</button>
        <button id="pip-extend-btn" type="button" class="act">+5m</button>
        <button id="pip-finish-btn" type="button" class="act finish">Finish</button>
      </div>
    `;
    doc.body.appendChild(shell);

    doc.getElementById('pip-toggle-btn')?.addEventListener('click', () => {
      if (!currentStateRef || !currentHandlersRef) return;
      if (currentStateRef.status === 'running') {
        currentHandlersRef.onPause(currentStateRef.sessionId);
      } else if (currentStateRef.status === 'paused') {
        currentHandlersRef.onResume(currentStateRef.taskId);
      }
    });

    doc.getElementById('pip-extend-btn')?.addEventListener('click', () => {
      if (!currentStateRef || !currentHandlersRef) return;
      currentHandlersRef.onExtend5(currentStateRef.sessionId);
    });

    doc.getElementById('pip-finish-btn')?.addEventListener('click', () => {
      if (!currentStateRef || !currentHandlersRef) return;
      currentHandlersRef.onFinish(currentStateRef.taskId);
      pipWin.close();
    });

    doc.getElementById('pip-open-btn')?.addEventListener('click', () => {
      window.focus();
      currentHandlersRef?.onFocusApp();
    });

    pipWin.addEventListener('pagehide', () => {
      if (activePipWindow === pipWin) {
        activePipWindow = null;
        currentHandlersRef?.onClosed();
      }
    });

    renderFloatingMarkup(doc, initialState);
    return true;
  } catch {
    activePipWindow = null;
    return false;
  }
}

export function updateFloatingTimer(state: FloatingTimerState): void {
  currentStateRef = state;
  if (!activePipWindow || activePipWindow.closed) return;
  renderFloatingMarkup(activePipWindow.document, state);
}

export function closeFloatingTimer(): void {
  if (activePipWindow && !activePipWindow.closed) {
    activePipWindow.close();
  }
  activePipWindow = null;
}

export function isFloatingTimerOpen(): boolean {
  return Boolean(activePipWindow && !activePipWindow.closed);
}
