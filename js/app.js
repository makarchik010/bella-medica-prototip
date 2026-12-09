const GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxFZZ8S3ZOYza5cDpFcK2BACAA8lQyKjhSmqE_1RFMzTf2BoFHM125uXM2thIx8tl7G5w/exec';

let servicesList = [...DEFAULT_SERVICES];
let doctorsList = [...DEFAULT_DOCTORS];
let standardsList = [...DEFAULT_STANDARDS];

function handleImgFallback(imgEl, label) {
  const wrapper = imgEl.parentElement;
  if (!wrapper) return;
  wrapper.innerHTML = `<div class="img-fallback-card"><span>${label}</span></div>`;
}

// Динамические даты от сегодняшнего дня
function getUpcomingDates() {
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const result = [];
  const now = new Date();

  for (let i = 0; i < 4; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const label = i === 0
      ? 'Сегодня'
      : i === 1
        ? 'Завтра'
        : `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
    result.push(label);
  }
  return result;
}

// Маска телефона +7 (XXX) XXX-XX-XX (блокирует ввод букв)
function formatPhoneMask(rawValue) {
  let digits = rawValue.replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8') digits = '7' + digits.slice(1);
  if (digits[0] !== '7') digits = '7' + digits;
  digits = digits.slice(0, 11);

  let formatted = '+7';
  if (digits.length > 1) formatted += ' (' + digits.slice(1, 4);
  if (digits.length >= 4) formatted += ')';
  if (digits.length > 4) formatted += ' ' + digits.slice(4, 7);
  if (digits.length > 7) formatted += '-' + digits.slice(7, 9);
  if (digits.length > 9) formatted += '-' + digits.slice(9, 11);
  return formatted;
}

function attachInputValidators() {
  const nameInput = document.getElementById('patientName');
  const phoneInput = document.getElementById('patientPhone');

  if (nameInput) {
    nameInput.addEventListener('input', () => {
      nameInput.value = nameInput.value.replace(/[^a-zA-Zа-яА-ЯёЁ\s-]/g, '');
    });
  }

  if (phoneInput) {
    phoneInput.addEventListener('input', () => {
      phoneInput.value = formatPhoneMask(phoneInput.value);
    });
    phoneInput.addEventListener('focus', () => {
      if (!phoneInput.value) phoneInput.value = '+7 (';
    });
  }
}

// 1. Клинический навигатор по задачам
let activeConcernId = CLINICAL_CONCERNS[0].id;

function renderConcierge() {
  const listEl = document.getElementById('concernList');
  const stageEl = document.getElementById('protocolStage');

  listEl.innerHTML = CLINICAL_CONCERNS.map(item => `
    <button
      type="button"
      class="concern-btn ${item.id === activeConcernId ? 'active' : ''}"
      onclick="selectConcern('${item.id}')"
    >
      <div>
        <span class="concern-btn-title">${item.title}</span>
        <span class="concern-btn-sub">${item.sub}</span>
      </div>
      <span>→</span>
    </button>
  `).join('');

  const current = CLINICAL_CONCERNS.find(c => c.id === activeConcernId) || CLINICAL_CONCERNS[0];
  stageEl.innerHTML = `
    <div class="stage-visual">
      <img
        src="${current.image}"
        alt="${current.protocolName}"
        onerror="handleImgFallback(this, '${current.fallbackLabel}')"
      />
    </div>
    <div>
      <div class="stage-kicker">${current.kicker}</div>
      <h3 class="stage-title">${current.protocolName}</h3>
      <p class="stage-desc">${current.description}</p>
      <div class="stage-specs">
        <div class="spec-box">
          <div class="spec-label">Длительность / Реабилитация</div>
          <div class="spec-value">${current.duration} · ${current.recovery}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">Стоимость по прайсу</div>
          <div class="spec-value">${current.price}</div>
        </div>
      </div>
      <button
        type="button"
        class="btn-solid"
        style="width:100%;"
        onclick="openBookingDrawer('${current.protocolName}', '${current.price}')"
      >
        Записаться на этот протокол
      </button>
    </div>
  `;
}

function selectConcern(id) {
  activeConcernId = id;
  renderConcierge();
}

// 2. Упрощённый реестр услуг и прайс
let activeFilter = 'all';
let openServiceId = DEFAULT_SERVICES[0].id;

function renderPriceLedger() {
  const ledgerEl = document.getElementById('priceLedger');
  const items = activeFilter === 'all'
    ? servicesList
    : servicesList.filter(s => s.category === activeFilter);

  ledgerEl.innerHTML = items.map(srv => {
    const isOpen = srv.id === openServiceId;
    return `
      <div class="ledger-row ${isOpen ? 'open' : ''}">
        <div class="ledger-row-main" onclick="toggleLedgerRow('${srv.id}')">
          <div>
            <div class="row-cat-tag">${srv.categoryLabel}</div>
            <div class="row-title">${srv.title}</div>
          </div>
          <div class="row-right">
            <span class="row-price">${srv.price}</span>
            <span class="row-toggle">${isOpen ? '−' : '+'}</span>
          </div>
        </div>
        <div class="ledger-row-details">
          <div>
            <p class="detail-text">${srv.details}</p>
            <div class="detail-meta" style="margin-top:8px;">
              <span><strong>Длительность:</strong> ${srv.duration}</span>
              ${srv.device ? `<span><strong>Оборудование / Препарат:</strong> ${srv.device}</span>` : ''}
            </div>
            ${srv.courseNote ? `<div class="course-inline-note" style="margin-top:6px;">${srv.courseNote}</div>` : ''}
          </div>
          <div class="detail-actions">
            <button
              type="button"
              class="btn-editorial"
              onclick="openBookingDrawer('${srv.title}', '${srv.price}')"
            >
              Записаться
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleLedgerRow(id) {
  openServiceId = openServiceId === id ? null : id;
  renderPriceLedger();
}

document.querySelectorAll('.filter-link').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-link').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    renderPriceLedger();
  });
});

// 3. Рендер врачей и стандартов
function renderDoctors(list) {
  const grid = document.getElementById('specialistsGrid');
  if (!grid || !Array.isArray(list) || !list.length) return;
  grid.classList.toggle('has-two', list.length > 1);

  grid.innerHTML = list.map(doc => {
    const chips = String(doc.chips || '').split(',').map(c => c.trim()).filter(Boolean);
    return `
      <article class="specialist-card">
        <div class="specialist-photo">
          <img
            src="${doc.image || 'doctor-smolina.jpg'}"
            alt="${doc.name}"
            onerror="handleImgFallback(this, '${doc.name}')"
          />
        </div>
        <div class="specialist-body">
          <div>
            <span class="eyebrow">${doc.badge || 'Специалист клиники'}</span>
            <h3 class="specialist-name">${doc.name}</h3>
            <p class="specialist-roles" style="margin:6px 0 12px;">${doc.roles}</p>
            <p class="specialist-bio">${doc.bio}</p>
          </div>
          <div>
            <div class="credentials-strip">
              ${chips.map(ch => `<span class="cred-chip">${ch}</span>`).join('')}
            </div>
            <button type="button" class="btn-solid" style="width:100%;margin-top:8px;" onclick="openBookingDrawer('Приём: ${doc.name}', 'по прайсу')">
              Записаться к специалисту
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderStandards(list) {
  const grid = document.getElementById('standardsGrid');
  if (!grid || !Array.isArray(list) || !list.length) return;

  grid.innerHTML = list.map(st => `
    <article class="triptych-item">
      <div class="triptych-img">
        <img
          src="${st.image || 'icoone-body.jpg'}"
          alt="${st.title}"
          onerror="handleImgFallback(this, '${st.title}')"
        />
      </div>
      <div class="triptych-meta">
        <span class="triptych-index">${st.indexLabel || ''}</span>
        <h3>${st.title}</h3>
        <p>${st.description}</p>
      </div>
    </article>
  `).join('');
}

// 4. Пошаговая онлайн-запись с валидацией
const bookingState = {
  step: 1,
  category: 'hardware',
  service: 'Вакуумно-роликовый массаж Icoone Laser',
  price: 'от 4 500 ₽',
  date: 'Завтра',
  time: '14:00',
  name: '',
  phone: '',
  consent: true
};

function openCurrentOfferBooking() {
  const tagEl = document.getElementById('tickerTag');
  const textEl = document.getElementById('tickerText');
  const offerTitle = textEl ? textEl.textContent.trim() : 'Спецпредложение месяца';
  const offerTag = tagEl ? tagEl.textContent.trim() : 'По акции';
  openBookingDrawer(offerTitle, offerTag);
}

function openBookingDrawer(serviceName, servicePrice) {
  const dates = getUpcomingDates();
  if (!dates.includes(bookingState.date)) {
    bookingState.date = dates[1];
  }

  if (serviceName) {
    bookingState.service = serviceName;
    bookingState.price = servicePrice || 'по прайсу';
    bookingState.step = 3;
  } else {
    bookingState.step = 1;
  }
  forceCloseDrawers();
  document.getElementById('bookingOverlay').classList.add('open');
  renderBookingStep();
}

function openLicenseDrawer() {
  forceCloseDrawers();
  document.getElementById('licenseOverlay').classList.add('open');
}

function openPolicyDrawer(e) {
  if (e) e.preventDefault();
  document.getElementById('policyOverlay').classList.add('open');
}

function forceCloseDrawers() {
  document.getElementById('bookingOverlay').classList.remove('open');
  const license = document.getElementById('licenseOverlay');
  if (license) license.classList.remove('open');
  const policy = document.getElementById('policyOverlay');
  if (policy) policy.classList.remove('open');
}

function closeAllDrawers(e) {
  if (e.target.classList.contains('drawer-overlay')) {
    forceCloseDrawers();
  }
}

function updateProgressSegments() {
  for (let i = 1; i <= 4; i++) {
    const seg = document.getElementById('pSeg' + i);
    if (seg) seg.classList.toggle('active', i <= bookingState.step);
  }
}

function renderBookingStep() {
  updateProgressSegments();
  const body = document.getElementById('bookingDrawerBody');

  if (bookingState.step === 1) {
    const dirs = [
      { key: 'hardware', name: 'Аппаратная косметология', sub: 'Icoone Laser, Exilis BTL, SkinHale, Innovation Pro' },
      { key: 'injection', name: 'Инъекционные методики', sub: 'Radiesse, Belotero Lips, нити APTOS, ботулинотерапия' },
      { key: 'aesthetic', name: 'Терапия, акне и трихология', sub: 'Фотодинамика REVIXAN, лечение кожи головы' }
    ];
    body.innerHTML = `
      <span class="eyebrow">Шаг 1 из 4 · Направление</span>
      <p style="font-size:14px;color:var(--ink-dark-muted);margin-bottom:16px;">Выберите профиль специалиста или методику:</p>
      ${dirs.map(d => `
        <button type="button" class="choice-item ${bookingState.category === d.key ? 'selected' : ''}" onclick="chooseBookingCat('${d.key}')">
          <div>
            <div class="choice-name">${d.name}</div>
            <div class="choice-sub">${d.sub}</div>
          </div>
          <span class="choice-price">→</span>
        </button>
      `).join('')}
      <div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--line-light);">
        <a href="https://dikidi.ru/ru/profile/bellamedica_981822" target="_blank" rel="noopener" class="btn-ghost" style="display:block;width:100%;">
          Выбрать свободное окно сразу в DIKIDI
        </a>
      </div>
    `;
  } else if (bookingState.step === 2) {
    const list = servicesList.filter(s => s.category === bookingState.category);
    body.innerHTML = `
      <span class="eyebrow">Шаг 2 из 4 · Процедура</span>
      <p style="font-size:14px;color:var(--ink-dark-muted);margin-bottom:16px;">Уточните желаемую процедуру:</p>
      ${list.map(s => `
        <button type="button" class="choice-item ${bookingState.service === s.title ? 'selected' : ''}" onclick="chooseBookingProc('${s.title}', '${s.price}')">
          <div>
            <div class="choice-name">${s.title}</div>
            <div class="choice-sub">${s.duration}</div>
          </div>
          <span class="choice-price">${s.price}</span>
        </button>
      `).join('')}
      <div class="drawer-actions" style="margin-top:14px;">
        <button type="button" class="btn-ghost" style="width:100%;" onclick="setBookingStep(1)">Назад</button>
      </div>
    `;
  } else if (bookingState.step === 3) {
    const dates = getUpcomingDates();
    const times = ['10:00', '12:00', '14:00', '16:00', '17:30', '19:00'];
    body.innerHTML = `
      <span class="eyebrow">Шаг 3 из 4 · Дата и время</span>
      <div style="background:var(--bg-paper);border:1px solid var(--line-light);padding:12px 14px;margin-bottom:18px;font-size:13.5px;">
        <strong>${bookingState.service}</strong> · ${bookingState.price}
      </div>
      <div class="field-label">Предпочтительный день</div>
      <div class="grid-slots" style="grid-template-columns:repeat(2,1fr);">
        ${dates.map(d => `
          <button type="button" class="slot-box ${bookingState.date === d ? 'selected' : ''}" onclick="chooseBookingDate('${d}')">${d}</button>
        `).join('')}
      </div>
      <div class="field-label">Удобное время визита</div>
      <div class="grid-slots">
        ${times.map(t => `
          <button type="button" class="slot-box ${bookingState.time === t ? 'selected' : ''}" onclick="chooseBookingTime('${t}')">${t}</button>
        `).join('')}
      </div>
      <p style="font-size:12px;color:var(--ink-dark-muted);margin-bottom:18px;">
        Администратор свяжется с вами и зафиксирует окно в расписании DIKIDI.
      </p>
      <div class="drawer-actions">
        <button type="button" class="btn-ghost" onclick="setBookingStep(2)">Назад</button>
        <button type="button" class="btn-solid" style="flex:1;" onclick="setBookingStep(4)">Далее</button>
      </div>
    `;
  } else if (bookingState.step === 4) {
    body.innerHTML = `
      <span class="eyebrow">Шаг 4 из 4 · Контакты пациента</span>
      <div style="background:var(--bg-paper);border:1px solid var(--line-light);padding:12px 14px;margin-bottom:18px;font-size:13px;">
        <strong>${bookingState.service}</strong><br>
        Визит: ${bookingState.date}, ${bookingState.time} · ${bookingState.price}
      </div>
      <div class="field-block">
        <label class="field-label" for="patientName">Имя и фамилия</label>
        <input type="text" id="patientName" class="field-input" placeholder="Анна Смирнова" value="${bookingState.name}" />
      </div>
      <div class="field-block">
        <label class="field-label" for="patientPhone">Контактный телефон</label>
        <input type="tel" id="patientPhone" inputmode="tel" class="field-input" placeholder="+7 (999) 123-45-67" value="${bookingState.phone}" />
      </div>
      <label class="consent-box">
        <input type="checkbox" id="patientConsent" ${bookingState.consent ? 'checked' : ''} />
        <span>Я соглашаюсь на обработку персональных данных в соответствии с <a href="#" onclick="openPolicyDrawer(event)" style="color:var(--ink-dark);text-decoration:underline;">Политикой конфиденциальности (152-ФЗ)</a> клиники «Bella Medica».</span>
      </label>
      <div class="drawer-actions">
        <button type="button" class="btn-ghost" onclick="setBookingStep(3)">Назад</button>
        <button type="button" class="btn-solid" style="flex:1;" onclick="confirmBooking()">Подтвердить запись</button>
      </div>
    `;
    attachInputValidators();
  } else if (bookingState.step === 5) {
    body.innerHTML = `
      <div style="background:var(--bg-paper);border:1px solid var(--line-light);padding:24px 20px;">
        <span class="eyebrow">Заявка зарегистрирована</span>
        <h4 style="font-family:var(--font-serif);font-size:24px;font-weight:500;margin-bottom:10px;">
          Благодарим, ${bookingState.name}
        </h4>
        <p style="font-size:14px;color:var(--ink-dark-muted);margin-bottom:18px;">
          Администратор клиники Bella Medica получил запрос на <strong>${bookingState.service}</strong> (${bookingState.date}, ${bookingState.time}) и свяжется с вами для подтверждения окна в DIKIDI.
        </p>
        <a href="https://dikidi.ru/ru/profile/bellamedica_981822" target="_blank" rel="noopener" class="btn-solid" style="display:block;width:100%;margin-bottom:10px;">
          Открыть календарь DIKIDI
        </a>
        <button type="button" class="btn-ghost" style="width:100%;" onclick="forceCloseDrawers()">Вернуться на сайт</button>
      </div>
    `;
  }
}

function setBookingStep(step) {
  bookingState.step = step;
  renderBookingStep();
}

function chooseBookingCat(cat) {
  bookingState.category = cat;
  bookingState.step = 2;
  renderBookingStep();
}

function chooseBookingProc(title, price) {
  bookingState.service = title;
  bookingState.price = price;
  bookingState.step = 3;
  renderBookingStep();
}

function chooseBookingDate(date) {
  bookingState.date = date;
  renderBookingStep();
}

function chooseBookingTime(time) {
  bookingState.time = time;
  renderBookingStep();
}

async function confirmBooking() {
  const name = document.getElementById('patientName').value.trim();
  const phone = document.getElementById('patientPhone').value.trim();
  const consent = document.getElementById('patientConsent').checked;
  const phoneDigits = phone.replace(/\D/g, '');

  if (name.length < 2) {
    showToastBanner('Введите корректное имя (минимум 2 буквы)');
    return;
  }
  if (phoneDigits.length !== 11) {
    showToastBanner('Введите полный номер телефона из 11 цифр');
    return;
  }
  if (!consent) {
    showToastBanner('Требуется согласие по 152-ФЗ');
    return;
  }

  bookingState.name = name;
  bookingState.phone = phone;

  if (GAS_WEBAPP_URL && GAS_WEBAPP_URL.startsWith('https://')) {
    try {
      await fetch(GAS_WEBAPP_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'website_booking',
          name: bookingState.name,
          phone: bookingState.phone,
          service: bookingState.service,
          price: bookingState.price,
          date: bookingState.date,
          time: bookingState.time
        })
      });
    } catch (e) {
      console.error('Ошибка отправки заявки:', e);
    }
  }

  bookingState.step = 5;
  renderBookingStep();
}

// 5. Синхронизация с Google Apps Script
function syncOfferDOM(tag, text) {
  const tTag = document.getElementById('tickerTag');
  const tText = document.getElementById('tickerText');
  const fTag = document.getElementById('featuredOfferTag');
  const fTitle = document.getElementById('featuredOfferTitle');

  if (tTag) tTag.textContent = tag;
  if (tText) tText.textContent = text;
  if (fTag) fTag.textContent = tag;
  if (fTitle) fTitle.textContent = text;
}

function renderReviews(list) {
  const grid = document.getElementById('reviewsGrid');
  if (!grid || !Array.isArray(list) || !list.length) return;
  grid.innerHTML = list.map(r => `
    <article class="review-card">
      <div class="review-top">
        <span class="review-proc">${r.procedure || 'Процедура клиники'}</span>
        <span class="review-stars">★★★★★</span>
      </div>
      <p class="review-text">«${r.text}»</p>
      <div class="review-author"><strong>${r.author}</strong> · ${r.role || 'Пациент клиники'}</div>
    </article>
  `).join('');
}

function showToastBanner(msg) {
  const toast = document.getElementById('toastBanner');
  toast.textContent = msg;
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2600);
}

async function initSite() {
  renderDoctors(doctorsList);
  renderStandards(standardsList);
  renderReviews(DEFAULT_REVIEWS);
  renderConcierge();
  renderPriceLedger();

  if (GAS_WEBAPP_URL && GAS_WEBAPP_URL.startsWith('https://')) {
    try {
      const res = await fetch(GAS_WEBAPP_URL);
      if (res.ok) {
        const remoteData = await res.json();
        if (remoteData.offer && remoteData.offer.text) {
          syncOfferDOM(remoteData.offer.tag, remoteData.offer.text);
        }
        if (remoteData.services && remoteData.services.length) {
          servicesList = remoteData.services;
          openServiceId = servicesList[0].id;
          renderPriceLedger();
        }
        if (remoteData.doctors && remoteData.doctors.length) {
          doctorsList = remoteData.doctors;
          renderDoctors(doctorsList);
        }
        if (remoteData.standards && remoteData.standards.length) {
          standardsList = remoteData.standards;
          renderStandards(standardsList);
        }
        if (remoteData.reviews && remoteData.reviews.length) {
          renderReviews(remoteData.reviews);
        }
      }
    } catch (err) {
      console.log('Используются локальные данные');
    }
  }
}

initSite();
