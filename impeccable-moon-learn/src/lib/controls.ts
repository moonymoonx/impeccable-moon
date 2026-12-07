export function setupTablist(
  tablist: Element | null,
  onActivate: (button: HTMLButtonElement) => void,
): void {
  if (!tablist) return;
  const buttons = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  if (buttons.length === 0) return;

  const activate = (btn: HTMLButtonElement, moveFocus: boolean) => {
    buttons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.classList.toggle('is-selected', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.tabIndex = active ? 0 : -1;
    });
    if (moveFocus) btn.focus();
    onActivate(btn);
  };

  buttons.forEach((btn, idx) => {
    const initiallyActive = btn.getAttribute('aria-selected') === 'true';
    btn.tabIndex = initiallyActive ? 0 : -1;
    btn.addEventListener('click', () => activate(btn, false));
    btn.addEventListener('keydown', (event) => {
      let nextIndex = -1;
      if (event.key === 'ArrowRight') nextIndex = (idx + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') nextIndex = (idx - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = buttons.length - 1;
      if (nextIndex >= 0) {
        event.preventDefault();
        activate(buttons[nextIndex], true);
      }
    });
  });
}

const copyTimers = new WeakMap<HTMLButtonElement, number>();

export function bindCopyButton(
  button: HTMLButtonElement,
  getText: () => string,
  defaultLabel = 'Copy prompt',
): void {
  button.addEventListener('click', async () => {
    const prior = copyTimers.get(button);
    if (prior !== undefined) {
      window.clearTimeout(prior);
    }

    const labelSpan = button.querySelector<HTMLElement>('[data-copy-label]') || button;
    try {
      await navigator.clipboard.writeText(getText());
      labelSpan.textContent = 'Copied';
    } catch {
      labelSpan.textContent = 'Copy manually';
    }

    const id = window.setTimeout(() => {
      labelSpan.textContent = defaultLabel;
      copyTimers.delete(button);
    }, 1500);
    copyTimers.set(button, id);
  });
}

const ACTIVE_KEY_SELECTOR = '.is-active, [aria-selected="true"], [aria-pressed="true"]';

function placeInstrumentThumb(strip: HTMLElement): void {
  const keys = Array.from(strip.querySelectorAll<HTMLElement>('.ks-instrument-key'));
  const activeKey = strip.querySelector<HTMLElement>(`.ks-instrument-key:is(${ACTIVE_KEY_SELECTOR})`);
  const stripRect = strip.getBoundingClientRect();

  if (!activeKey || keys.length === 0 || stripRect.width === 0) {
    strip.classList.remove('has-thumb');
    return;
  }

  const firstTop = keys[0].getBoundingClientRect().top;
  const lastTop = keys[keys.length - 1].getBoundingClientRect().top;
  const isWrapped = Math.abs(lastTop - firstTop) > 6;

  if (isWrapped) {
    strip.classList.add('is-wrapped');
    strip.classList.remove('has-thumb');
    const existing = strip.querySelector<HTMLElement>(':scope > .ks-thumb');
    existing?.remove();
    return;
  }

  strip.classList.remove('is-wrapped');
  const keyRect = activeKey.getBoundingClientRect();
  const styles = getComputedStyle(strip);
  const parsedWidth = parseFloat(styles.width);
  const scale = parsedWidth > 0 ? stripRect.width / parsedWidth : 1;
  const borderLeft = parseFloat(styles.borderLeftWidth) || 0;
  const x = Math.round(((keyRect.left - stripRect.left) / scale - borderLeft + strip.scrollLeft) * 100) / 100;
  const w = Math.round((keyRect.width / scale) * 100) / 100;

  let thumb = strip.querySelector<HTMLElement>(':scope > .ks-thumb');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'ks-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    thumb.style.transition = 'none';
    thumb.style.width = `${w}px`;
    thumb.style.transform = `translateX(${x}px)`;
    strip.appendChild(thumb);
    void thumb.offsetWidth;
    thumb.style.transition = '';
  }

  if (thumb.style.width !== `${w}px`) {
    thumb.style.width = `${w}px`;
  }
  const transform = `translateX(${x}px)`;
  if (thumb.style.transform !== transform) {
    thumb.style.transform = transform;
  }
  strip.classList.add('has-thumb');
}

function attachStrip(strip: HTMLElement): void {
  if (strip.dataset.thumbAttached) return;
  strip.dataset.thumbAttached = '1';
  placeInstrumentThumb(strip);

  const observer = new MutationObserver((records) => {
    const relevant = records.some(
      (r) => r.target !== strip && !(r.target as Element).classList?.contains('ks-thumb'),
    );
    if (relevant) placeInstrumentThumb(strip);
  });
  observer.observe(strip, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'aria-selected', 'aria-pressed'],
    childList: true,
  });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => placeInstrumentThumb(strip));
    ro.observe(strip);
  }

  let pointerId: number | null = null;
  let dragging = false;
  let startX = 0;
  let lastKey: Element | null = null;
  const keyAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest('.ks-instrument-key') ?? null;

  strip.addEventListener('pointerdown', (event) => {
    if (!['mouse', 'pen'].includes(event.pointerType) || !event.isPrimary || event.button !== 0 || pointerId !== null) {
      return;
    }
    pointerId = event.pointerId;
    dragging = false;
    startX = event.clientX;
    lastKey = keyAt(event.clientX, event.clientY);
  });

  strip.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointerId) return;
    if (!dragging && Math.abs(event.clientX - startX) < 6) return;
    dragging = true;
    const hit = keyAt(event.clientX, event.clientY);
    if (hit && hit !== lastKey && strip.contains(hit)) {
      lastKey = hit;
      (hit as HTMLElement).click();
    }
  });

  const resetDrag = () => {
    pointerId = null;
    dragging = false;
    lastKey = null;
  };

  window.addEventListener('pointerup', (event) => {
    if (event.pointerId === pointerId) resetDrag();
  });
  window.addEventListener('pointercancel', (event) => {
    if (event.pointerId === pointerId) resetDrag();
  });
  window.addEventListener('blur', resetDrag);
}

export function initInstrumentStrips(): void {
  const win = window as unknown as { __impeccableStripsInit?: boolean };
  const refreshAll = () => {
    document.querySelectorAll<HTMLElement>('.ks-instrument-strip').forEach((strip) => {
      attachStrip(strip);
      placeInstrumentThumb(strip);
    });
  };

  refreshAll();
  if (win.__impeccableStripsInit) return;
  win.__impeccableStripsInit = true;

  document.fonts?.ready.then(refreshAll);
  window.addEventListener('impeccable:chapter-change', () => {
    window.requestAnimationFrame(refreshAll);
  });
  window.addEventListener('resize', refreshAll, { passive: true });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  initInstrumentStrips();
}
