(() => {
  'use strict';
  if (window.__toolverseForgedInitialized) return;
  window.__toolverseForgedInitialized = true;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const inferIntent = value => {
    const text = String(value || '').toLowerCase();
    if (/image|photo|jpg|jpeg|png|webp|crop|resize|compress/.test(text)) return 'image';
    if (/pdf|document|merge|split|page/.test(text)) return 'pdf';
    if (/calculate|calculator|interest|tax|emi|bmi|percentage|age|grade/.test(text)) return 'calculate';
    if (/code|json|xml|html|css|javascript|regex|uuid|hash|sql|developer/.test(text)) return 'developer';
    if (/text|word|character|case|line/.test(text)) return 'text';
    return 'general';
  };

  const input = document.getElementById('hero-search');
  const resolver = document.querySelector('[data-command-resolver]');
  const execute = document.querySelector('[data-command-execute]');
  const resolve = () => {
    if (!input || !resolver) return;
    const intent = inferIntent(input.value);
    resolver.dataset.intent = intent;
    resolver.textContent = `intent: ${input.value.trim() ? intent : 'ready'}`;
  };
  input?.addEventListener('input', resolve);
  resolve();

  const openCommandBench = () => {
    if (window.ToolVerseExperience?.openCommandPalette) {
      window.ToolVerseExperience.openCommandPalette();
      return;
    }
    if (input) {
      input.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      requestAnimationFrame(() => input.focus({ preventScroll: true }));
      return;
    }
    const root = document.documentElement.dataset.basePath || '..';
    location.href = `${root}/index.html#command-bench`;
  };
  document.querySelectorAll('[data-command-trigger]').forEach(button => {
    button.addEventListener('click', () => {
      if (!window.ToolVerseExperience?.openCommandPalette) openCommandBench();
    });
  });
  execute?.addEventListener('click', () => {
    const first = document.querySelector('#hero-search-results a');
    if (first) first.click();
    else input?.focus();
  });

  document.querySelectorAll('.forge-bay').forEach(bay => {
    const activate = () => window.ArcadeFabric?.focus?.(bay);
    bay.addEventListener('pointerenter', activate, { passive: true });
    bay.addEventListener('focusin', activate);
  });

  const workspace = document.querySelector('.tool-workspace');
  if (workspace) {
    workspace.dataset.forgeState = 'ready';
    const state = document.createElement('div');
    state.className = 'forge-workspace-state';
    state.setAttribute('role', 'status');
    state.setAttribute('aria-live', 'polite');
    state.innerHTML = '<span aria-hidden="true">◆</span><span>Instrument state: <strong>ready</strong></span>';
    workspace.querySelector('.tool-interface-body')?.prepend(state);
    if (!reducedMotion.matches) {
      workspace.classList.add('is-calibrating');
      setTimeout(() => workspace.classList.remove('is-calibrating'), 760);
    }
    const setState = next => {
      if (workspace.dataset.forgeState === next) return;
      workspace.dataset.forgeState = next;
      const label = state.querySelector('strong');
      if (label) label.textContent = next;
    };
    workspace.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (/reset|clear|start over/i.test(`${button.id} ${button.textContent}`)) { setState('ready'); return; }
      if (button.matches('.btn-primary,[id*="process"],[id*="convert"],[id*="action"]')) {
        button.classList.add('is-tool-locked');
        setState('processing');
        setTimeout(() => button.classList.remove('is-tool-locked'), 280);
      }
    }, true);
    const resultSelector = '.pdf-result-panel,.calculator-result-panel,[data-calculator-result],.image-preview-card--result,.output-section,.result-section';
    let isCheckingResults = false;
    const observeResults = new MutationObserver(() => {
      if (isCheckingResults) return;
      isCheckingResults = true;
      requestAnimationFrame(() => {
        isCheckingResults = false;
        const visibleResult = [...workspace.querySelectorAll(resultSelector)].find(node => !node.hidden && getComputedStyle(node).display !== 'none');
        if (!visibleResult) return;
        if (!visibleResult.classList.contains('forge-result-released')) {
          visibleResult.classList.add('forge-result-released');
        }
        setState('complete');
      });
    });
    observeResults.observe(workspace, { subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
  }
})();
