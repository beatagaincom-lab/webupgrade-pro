/* Local, deterministic example. No AI, network, persistence or real publication. */
(() => {
  'use strict';
  const root = document.getElementById('ownership-demo');
  if (!root || root.dataset.odReady === 'true') return;
  root.dataset.odReady = 'true';

  const get = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const form = get('.od-form');
  const time = get('#od-closing-time');
  const error = get('#od-time-error');
  const status = get('[data-od-status]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const baselineCopy = 'Wir bieten diverse Dienstleistungen an und sind Ihr kompetenter Partner rund um Holz.';
  const improvedCopy = 'Wir planen und fertigen Möbel nach Mass. Von der ersten Idee bis zum fertigen Stück begleiten wir Ihr Projekt persönlich.';
  const scenarios = {
    hours: {
      title: 'Samstags länger geöffnet.',
      description: 'Eine kleine Änderung. Sie können die neue Schlusszeit selbst wählen.',
      prompt: closing => `«Wir haben samstags neu bis ${closing} Uhr geöffnet. Bitte passe die Öffnungszeiten an.»`,
      result: closing => `Die Samstagszeit wurde auf 09.00–${closing} Uhr geändert.`
    },
    offer: {
      title: 'Ein Angebot kommt dazu.',
      description: 'Die Schreinerei bietet jetzt persönliche Beratung an. Das soll auch auf der Website sichtbar sein.',
      prompt: () => '«Ergänze unser neues Angebot: persönliche Beratung nach Terminvereinbarung. Wir besprechen Materialien, Gestaltung und die nächsten Schritte.»',
      result: () => 'Der Abschnitt «Persönliche Beratung» wurde ergänzt.'
    },
    copy: {
      title: 'Klar sagen, was Sie machen.',
      description: 'Weniger allgemeine Worte. Besucher sollen sofort verstehen, was das Unternehmen für sie macht.',
      prompt: () => '«Mach unseren Text konkreter: Wir planen und fertigen Möbel nach Mass und begleiten Kunden von der ersten Idee bis zum fertigen Stück.»',
      result: () => 'Der allgemeine Text beschreibt jetzt konkret Möbel nach Mass und die persönliche Begleitung.'
    }
  };
  const state = { scenario: 'hours', phase: 'idle', view: 'preview', closing: '16:00', dirty: false };
  const tour = { active: false, started: false, done: false, elapsed: 0, start: 0, frame: null, stage: -1 };
  const clock = value => /^\d{2}:\d{2}$/.test(value) ? value.replace(':', '.') : '…';

  function announce(message) { status.textContent = message; }

  function clearError() {
    error.hidden = true;
    error.textContent = '';
    time.removeAttribute('aria-invalid');
  }

  function timeInRange(value) {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
    return Boolean(match && Number(match[1]) <= 23 && Number(match[2]) <= 59 && minutes > 540);
  }

  function validTime() {
    if (!timeInRange(time.value)) {
      error.textContent = 'Bitte wählen Sie eine Schlusszeit nach 09.00 Uhr und spätestens 23.59 Uhr.';
      error.hidden = false;
      time.setAttribute('aria-invalid', 'true');
      announce('Die Schlusszeit ist noch nicht gültig. Bitte prüfen Sie das Zeitfeld.');
      time.focus();
      return false;
    }
    clearError();
    return true;
  }

  function refreshPrompt() {
    get('[data-od-prompt]').textContent = scenarios[state.scenario].prompt(clock(time.value));
  }

  function render() {
    const scenario = scenarios[state.scenario];
    const changed = state.phase !== 'idle' && state.view === 'preview';
    const phase = state.dirty ? 'idle' : state.phase;
    all('[data-od-scenario]').forEach(button => {
      const selected = button.dataset.odScenario === state.scenario;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    get('#od-workspace').setAttribute('aria-labelledby', `od-tab-${state.scenario}`);
    all('[data-od-view]').forEach(button => {
      const selected = button.dataset.odView === state.view;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    get('#od-site-stage').setAttribute('aria-labelledby', `od-view-${state.view}`);
    const step = phase === 'idle' ? 'describe' : phase === 'draft' ? 'preview' : 'approved';
    const steps = ['describe', 'preview', 'approved'];
    all('[data-od-step]').forEach(item => {
      if (item.dataset.odStep === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.dataset.done = String(steps.indexOf(item.dataset.odStep) < steps.indexOf(step));
    });
    get('[data-od-editor-title]').textContent = scenario.title;
    get('[data-od-editor-description]').textContent = scenario.description;
    get('[data-od-time-field]').hidden = state.scenario !== 'hours';
    time.disabled = state.scenario !== 'hours';
    refreshPrompt();
    get('[data-od-site-hours]').textContent = changed && state.scenario === 'hours' ? `09.00–${clock(state.closing)} Uhr` : '09.00–12.00 Uhr';
    get('[data-od-hours-target]').classList.toggle('od-changed', changed && state.scenario === 'hours');
    get('[data-od-hours-marker]').hidden = !(changed && state.scenario === 'hours');
    get('[data-od-site-copy]').textContent = changed && state.scenario === 'copy' ? improvedCopy : baselineCopy;
    get('[data-od-copy-target]').classList.toggle('od-changed', changed && state.scenario === 'copy');
    get('[data-od-offer-target]').hidden = !(changed && state.scenario === 'offer');
    get('[data-od-action="approve"]').disabled = state.phase !== 'draft' || state.dirty;
    get('[data-od-action="reset"]').disabled = state.phase === 'idle' && !state.dirty;
    get('.od-create').dataset.subdued = String(state.phase === 'draft' && !state.dirty);
    get('[data-od-create-label]').textContent = state.dirty ? 'Neue Vorschau erstellen' : 'Vorschau erstellen';
    const version = get('[data-od-version]');
    version.dataset.state = changed ? state.phase : 'idle';
    version.textContent = state.view === 'before' ? 'Ursprüngliche Version' : state.phase === 'approved' ? 'In der Demo freigegeben' : state.phase === 'draft' ? 'Noch nicht freigegeben' : 'Ausgangsversion';
    get('[data-od-result]').dataset.state = state.phase;
  }

  function animateChange() {
    if (reducedMotion.matches) return;
    const target = get(state.scenario === 'hours' ? '[data-od-hours-target]' : state.scenario === 'offer' ? '[data-od-offer-target]' : '[data-od-copy-target]');
    target.classList.remove('od-animate-change');
    void target.offsetWidth;
    target.classList.add('od-animate-change');
  }

  function reset(message = 'Die Änderung wurde zurückgenommen. Sie sehen wieder die Ausgangsversion.') {
    state.phase = 'idle';
    state.view = 'preview';
    state.dirty = false;
    clearError();
    render();
    announce(message);
  }

  function selectScenario(name, message = true) {
    if (!Object.prototype.hasOwnProperty.call(scenarios, name)) return;
    state.scenario = name;
    state.closing = '16:00';
    time.value = '16:00';
    reset(message ? `${scenarios[name].title} Erstellen Sie die Vorschau, um die Änderung zu sehen.` : 'Wählen Sie eine Änderung und erstellen Sie die Vorschau.');
  }

  function createPreview() {
    if (state.scenario === 'hours' && !validTime()) return false;
    state.closing = time.value;
    state.phase = 'draft';
    state.view = 'preview';
    state.dirty = false;
    render();
    animateChange();
    announce(`${scenarios[state.scenario].result(clock(state.closing))} Prüfen Sie die Vorschau. Es wurde noch nichts freigegeben.`);
    return true;
  }

  function approve() {
    if (state.phase !== 'draft' || state.dirty) return;
    state.phase = 'approved';
    state.view = 'preview';
    render();
    announce('In dieser Demo freigegeben. Sie können die Änderung weiterhin vergleichen und zurücknehmen. Es wurde nichts auf einer echten Website veröffentlicht.');
  }

  function renderTour() {
    const button = get('[data-od-action="tour"]');
    button.setAttribute('aria-pressed', String(tour.active));
    get('[data-od-tour-label]').textContent = tour.active ? 'Ablauf pausieren' : tour.done ? 'Erneut ansehen' : tour.started ? 'Ablauf fortsetzen' : 'Ablauf ansehen';
    get('[data-od-tour-icon]').innerHTML = tour.active
      ? '<path d="M7 4v12M13 4v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
      : '<path d="m7 4 9 6-9 6V4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>';
    get('.od-tour-track').hidden = !tour.started;
    get('[data-od-tour-progress]').value = tour.elapsed / 1000;
  }

  function pauseTour(announcePause = false) {
    if (!tour.active) return;
    tour.elapsed = Math.min(20000, performance.now() - tour.start);
    tour.active = false;
    cancelAnimationFrame(tour.frame);
    renderTour();
    if (announcePause) announce('Der Beispielablauf ist pausiert. Sie können fortsetzen oder die Demo selbst bedienen.');
  }

  function stopForInteraction() {
    if (!tour.started) return;
    pauseTour();
    tour.started = false;
    tour.done = false;
    tour.elapsed = 0;
    tour.stage = -1;
    renderTour();
  }

  function tick(now) {
    if (!tour.active) return;
    tour.elapsed = Math.min(20000, now - tour.start);
    const nextStage = tour.elapsed >= 17000 ? 4 : tour.elapsed >= 13000 ? 3 : tour.elapsed >= 10000 ? 2 : tour.elapsed >= 5000 ? 1 : 0;
    // Apply every crossed stage, including when a busy device skips frames.
    for (let stage = tour.stage + 1; stage <= nextStage; stage += 1) {
      if (stage === 0) announce('Beispielablauf: Zuerst beschreiben Sie die gewünschte Änderung. Samstag soll neu bis 16.00 Uhr geöffnet sein.');
      if (stage === 1) createPreview();
      if (stage === 2) { state.view = 'before'; render(); announce('Zum Vergleich die ursprüngliche Version: Samstag 09.00–12.00 Uhr.'); }
      if (stage === 3) { state.view = 'preview'; render(); announce('Die neue Vorschau: Samstag 09.00–16.00 Uhr. Erst nach Ihrer Prüfung geben Sie die Änderung frei.'); }
      if (stage === 4) approve();
    }
    tour.stage = nextStage;
    get('[data-od-tour-progress]').value = tour.elapsed / 1000;
    if (tour.elapsed >= 20000) {
      tour.active = false;
      tour.done = true;
      renderTour();
      announce('Der Beispielablauf ist beendet. Probieren Sie jetzt selbst eine andere Schlusszeit, ein neues Angebot oder einen klareren Text aus.');
      return;
    }
    tour.frame = requestAnimationFrame(tick);
  }

  function toggleTour() {
    if (tour.active) { pauseTour(true); return; }
    if (!tour.started || tour.done) {
      tour.elapsed = 0;
      tour.stage = -1;
      tour.done = false;
      tour.started = true;
      selectScenario('hours', false);
    }
    tour.active = true;
    tour.start = performance.now() - tour.elapsed;
    renderTour();
    tour.frame = requestAnimationFrame(tick);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    stopForInteraction();
    if (createPreview() && window.matchMedia('(max-width: 760px)').matches) {
      get('.od-preview-tools').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
    }
  });
  time.addEventListener('input', () => {
    stopForInteraction();
    clearError();
    state.dirty = state.phase !== 'idle' && time.value !== state.closing;
    render();
  });
  time.addEventListener('change', () => {
    if (!timeInRange(time.value)) announce('Bitte wählen Sie eine Schlusszeit nach 09.00 Uhr und spätestens 23.59 Uhr.');
    else if (state.dirty) announce('Ihre neue Eingabe ist noch nicht in der Vorschau. Wählen Sie «Neue Vorschau erstellen».');
    else if (state.phase === 'idle') announce('Ihre Eingabe ist bereit. Erstellen Sie eine Vorschau, um die gewählte Schlusszeit zu prüfen.');
    else announce(`${scenarios.hours.result(clock(state.closing))} ${state.phase === 'approved' ? 'Diese Version ist in der Demo freigegeben.' : 'Die Eingabe entspricht der aktuellen Vorschau. Sie können sie prüfen und freigeben.'}`);
  });
  all('[data-od-scenario]').forEach(button => button.addEventListener('click', () => { stopForInteraction(); selectScenario(button.dataset.odScenario); }));
  all('[data-od-view]').forEach(button => button.addEventListener('click', () => {
    stopForInteraction();
    state.view = button.dataset.odView;
    render();
    announce(state.view === 'before' ? 'Sie sehen die ursprüngliche Version vor der Änderung.' : state.phase === 'idle' ? 'Noch keine Änderung vorbereitet. Erstellen Sie zuerst eine Vorschau.' : `${scenarios[state.scenario].result(clock(state.closing))} ${state.phase === 'approved' ? 'Diese Version ist in der Demo freigegeben.' : 'Diese Version ist noch nicht freigegeben.'}`);
  }));
  get('[data-od-action="approve"]').addEventListener('click', () => { stopForInteraction(); approve(); });
  get('[data-od-action="reset"]').addEventListener('click', () => { stopForInteraction(); reset(); });
  get('[data-od-action="tour"]').addEventListener('click', toggleTour);
  all('[role="tablist"]').forEach(tablist => tablist.addEventListener('keydown', event => {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  }));
  root.addEventListener('keydown', event => { if (event.key === 'Escape' && tour.active) { pauseTour(true); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseTour(); });
  window.addEventListener('pagehide', () => pauseTour());
  render();
  renderTour();
})();
