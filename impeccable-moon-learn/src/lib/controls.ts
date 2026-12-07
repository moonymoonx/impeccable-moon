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
