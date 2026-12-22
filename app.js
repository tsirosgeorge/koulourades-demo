/* Κουλουράδες Franchise — UI demo (no backend) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Nav ---------- */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open);
  });
  $$('.nav__links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('is-open')));

  const sticky = $('.sticky-cta');
  const booking = $('#booking');
  const onScroll = () => {
    nav.classList.toggle('is-scrolled', scrollY > 8);
    const r = booking.getBoundingClientRect();
    sticky.classList.toggle('is-hidden', scrollY < 400 || (r.top < innerHeight && r.bottom > 0));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: .12 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });

  /* ---------- Toast ---------- */
  const toast = (msg) => {
    const t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('is-on'), 2600);
  };

  /* ---------- Booking ---------- */
  const MONTHS = ['Ιανουάριος','Φεβρουάριος','Μάρτιος','Απρίλιος','Μάιος','Ιούνιος','Ιούλιος','Αύγουστος','Σεπτέμβριος','Οκτώβριος','Νοέμβριος','Δεκέμβριος'];
  const MONTHS_GEN = ['Ιανουαρίου','Φεβρουαρίου','Μαρτίου','Απριλίου','Μαΐου','Ιουνίου','Ιουλίου','Αυγούστου','Σεπτεμβρίου','Οκτωβρίου','Νοεμβρίου','Δεκεμβρίου'];
  const DAYS = ['Κυριακή','Δευτέρα','Τρίτη','Τετάρτη','Πέμπτη','Παρασκευή','Σάββατο'];
  // Ενδεικτικές ώρες, ομαδοποιημένες όπως στη φόρμα του site
  const PERIODS = [['Πρωινές', ['10:00','11:00','12:00']], ['Μεσημεριανές', ['13:00','14:00']], ['Απογευματινές', ['16:00','17:00','18:00']]];
  const SLOTS = PERIODS.flatMap(p => p[1]);
  const HOLIDAYS = ['12-24','12-25','12-26','12-31','1-1','1-6','3-25','5-1','8-15','10-28'];
  const MAX_DAYS_AHEAD = 75;

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today); maxDate.setDate(maxDate.getDate() + MAX_DAYS_AHEAD);

  const state = { view: new Date(today.getFullYear(), today.getMonth(), 1), date: null, time: null };

  // Ψεύτικη αλλά σταθερή διαθεσιμότητα για το demo
  const seed = (d, i = 0) => {
    let x = d.getFullYear() * 1000 + d.getMonth() * 37 + d.getDate() * 101 + i * 13;
    x = Math.sin(x) * 10000; return x - Math.floor(x);
  };
  const isOff = d => {
    const wd = d.getDay();
    return wd === 0 || wd === 6 || d <= today || d > maxDate || HOLIDAYS.includes(`${d.getMonth() + 1}-${d.getDate()}`);
  };
  const takenSlots = d => SLOTS.filter((_, i) => seed(d, i) < 0.38);
  const freeCount = d => SLOTS.length - takenSlots(d).length;
  const fmtLong = d => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;

  const calDays = $('#calDays');
  const prevBtn = $('[data-cal=prev]');
  const nextBtn = $('[data-cal=next]');

  function renderCalendar() {
    const y = state.view.getFullYear(), m = state.view.getMonth();
    $('#calTitle').textContent = `${MONTHS[m]} ${y}`;
    prevBtn.disabled = y === today.getFullYear() && m === today.getMonth();
    nextBtn.disabled = new Date(y, m + 1, 1) > maxDate;

    const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Δευτέρα πρώτη
    const total = new Date(y, m + 1, 0).getDate();
    calDays.innerHTML = '';
    for (let i = 0; i < offset; i++) calDays.insertAdjacentHTML('beforeend', '<span class="day day--empty"></span>');

    for (let d = 1; d <= total; d++) {
      const date = new Date(y, m, d);
      const b = document.createElement('button');
      b.className = 'day'; b.textContent = d; b.type = 'button';
      if (+date === +today) b.classList.add('day--today');
      const free = freeCount(date);
      if (isOff(date) || free === 0) {
        b.disabled = true;
        b.setAttribute('aria-label', `${fmtLong(date)}, μη διαθέσιμη`);
      } else {
        b.classList.add(free <= 3 ? 'day--few' : 'day--free');
        b.setAttribute('aria-label', `${fmtLong(date)}, ${free} διαθέσιμες ώρες`);
        if (state.date && +state.date === +date) b.classList.add('is-selected');
        b.addEventListener('click', () => selectDate(date));
      }
      calDays.appendChild(b);
    }
  }

  function selectDate(date) {
    state.date = date; state.time = null;
    renderCalendar(); renderSlots(); updateNext();
    if (isMobile()) scrollToEl($('#slotsTitle'));
  }

  function renderSlots() {
    const list = $('#slotsList');
    $('#slotsTitle').textContent = fmtLong(state.date);
    const taken = takenSlots(state.date);
    list.innerHTML = '';
    PERIODS.forEach(([label, group]) => {
      list.insertAdjacentHTML('beforeend', `<span class="slots__group">${label}</span>`);
      group.forEach(t => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'slot'; b.textContent = t;
        if (taken.includes(t)) { b.disabled = true; b.title = 'Κλεισμένη ώρα'; }
        if (state.time === t) b.classList.add('is-selected');
        b.addEventListener('click', () => {
          state.time = t;
          $$('.slot', list).forEach(s => s.classList.toggle('is-selected', s === b));
          updateNext();
          if (isMobile()) {
            const btn = $('#toStep2').getBoundingClientRect();
            if (btn.bottom > innerHeight - 16) scrollTo({ top: scrollY + btn.bottom - innerHeight + 32, behavior: 'smooth' });
          }
        });
        list.appendChild(b);
      });
    });
  }

  const updateNext = () => { $('#toStep2').disabled = !(state.date && state.time); };

  prevBtn.addEventListener('click', () => { state.view.setMonth(state.view.getMonth() - 1); renderCalendar(); });
  nextBtn.addEventListener('click', () => { state.view.setMonth(state.view.getMonth() + 1); renderCalendar(); });

  const isMobile = () => matchMedia('(max-width: 760px)').matches;
  const scrollToEl = (el, offset = 90) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - offset, behavior: 'smooth' });

  function goTo(step) {
    const li = $(`.booking__progress li[data-step="${step}"]`);
    $('#stepLabel').textContent = `Βήμα ${step} από 3 · ${li.textContent.replace(/^\d/, '').trim()}`;
    $$('.booking__step').forEach(p => p.classList.toggle('is-active', +p.dataset.panel === step));
    $$('.booking__progress li').forEach(li => {
      const n = +li.dataset.step;
      li.classList.toggle('is-active', n === step);
      li.classList.toggle('is-done', n < step);
    });
    const top = $('#bookingApp').getBoundingClientRect().top + scrollY - 100;
    if (Math.abs(scrollY - top) > 120) scrollTo({ top, behavior: 'smooth' });
  }

  $('#toStep2').addEventListener('click', () => {
    $('#summary').innerHTML = `
      <h4>Το ραντεβού σας</h4>
      <p class="summary__date">${fmtLong(state.date)}</p>
      <p class="summary__time">${state.time}</p>
      <button type="button" id="changeSlot">Αλλαγή ημερομηνίας</button>`;
    $('#changeSlot').addEventListener('click', () => goTo(1));
    goTo(2);
    setTimeout(() => $('#bookingForm [name=firstname]').focus({ preventScroll: true }), 350);
  });
  $('#back1').addEventListener('click', () => goTo(1));

  /* Form */
  const form = $('#bookingForm');
  $('#existing').addEventListener('change', e => { $('#existingRow').hidden = !e.target.checked; });
  form.addEventListener('input', e => e.target.classList.remove('is-invalid'));
  form.addEventListener('change', e => { const fs = e.target.closest('fieldset'); if (fs) fs.classList.remove('is-invalid'); });

  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    ['firstname', 'lastname', 'email', 'phone', 'city', 'zip', 'area'].forEach(n => {
      const f = form[n];
      const v = f.value.trim();
      const valid = v && (n !== 'email' || /^\S+@\S+\.\S+$/.test(v)) && (n !== 'phone' || v.replace(/\D/g, '').length >= 10);
      f.classList.toggle('is-invalid', !valid); if (!valid) ok = false;
    });
    $$('fieldset[data-required]', form).forEach(fs => {
      const has = $$('input:checked', fs).length > 0;
      fs.classList.toggle('is-invalid', !has); if (!has) ok = false;
    });
    if (!ok) { toast('Συμπληρώστε τα υποχρεωτικά πεδία (*)'); return; }

    const btn = form.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Αποστολή…';
    setTimeout(() => {
      btn.disabled = false; btn.textContent = 'Αποστολή';
      $('#doneTicket').innerHTML = `
        <div><small>Ημερομηνία</small><strong>${state.date.getDate()} ${MONTHS_GEN[state.date.getMonth()]}</strong></div>
        <div><small>Ώρα</small><strong>${state.time}</strong></div>
        <div><small>Επικοινωνία</small><strong>${form.contact.value}</strong></div>`;
      goTo(3);
    }, 900);
  });

  /* Προσθήκη στο ημερολόγιο (.ics) */
  $('#addCal').addEventListener('click', () => {
    const [h, m] = state.time.split(':').map(Number);
    const st = new Date(state.date); st.setHours(h, m);
    const en = new Date(st.getTime() + 60 * 60000);
    const f = d => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Koulourades//Franchise//EL', 'BEGIN:VEVENT',
      `UID:${Date.now()}@franchisekoulourades.gr`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(st)}`, `DTEND:${f(en)}`,
      'SUMMARY:Ραντεβού — Κουλουράδες Franchise', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'koulourades-rantevou.ics'; a.click();
    toast('Το ραντεβού προστέθηκε στο ημερολόγιο');
  });

  $('#restart').addEventListener('click', () => {
    form.reset(); $('#existingRow').hidden = true;
    state.date = null; state.time = null;
    $('#slotsTitle').textContent = 'Επιλέξτε ημερομηνία';
    $('#slotsList').innerHTML = '<p class="slots__empty">Διαλέξτε μια διαθέσιμη ημέρα από το ημερολόγιο για να δείτε τις ώρες.</p>';
    renderCalendar(); updateNext(); goTo(1);
  });

  renderCalendar();
})();
