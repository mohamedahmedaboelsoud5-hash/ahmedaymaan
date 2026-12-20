const STORAGE_KEY = 'academy_teachers_system_v1';
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

let state = loadData();
let currentTeacherId = null;
let currentStudentId = null;

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { teachers: [] };
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.teachers) ? parsed : { teachers: [] };
  } catch {
    return { teachers: [] };
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function formatMoney(num) {
  const n = Number(num) || 0;
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ₪`;
}

function formatDateWithDay(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return dateStr;
  return `${DAY_NAMES[d.getDay()]} - ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function getAllStudentsFlat() {
  const list = [];
  state.teachers.forEach(t => {
    (t.students || []).forEach(s => {
      list.push({ teacher: t, student: s });
    });
  });
  return list;
}

function getTeacher(id) {
  return state.teachers.find(t => t.id === id) || null;
}

function getStudent(teacherId, studentId) {
  const t = getTeacher(teacherId);
  if (!t) return null;
  return (t.students || []).find(s => s.id === studentId) || null;
}

function getStudentPaidForMonth(student, month, year) {
  return (student.payments || [])
    .filter(p => Number(p.month) === Number(month) && Number(p.year) === Number(year))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
}

// التنقل (صفحة داخل صفحة)
function navigate(viewName, opts = {}) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const target = btn.dataset.view;
    const isActive =
      target === viewName ||
      (target === 'teachers' && (viewName === 'teacher-detail' || viewName === 'student-detail'));
    btn.classList.toggle('active', isActive);
  });

  if (opts.teacherId) currentTeacherId = opts.teacherId;
  if (opts.studentId) currentStudentId = opts.studentId;

  updateBreadcrumb(viewName);

  if (viewName === 'home') renderHome();
  if (viewName === 'teachers') renderTeachers();
  if (viewName === 'teacher-detail') renderTeacherDetail();
  if (viewName === 'student-detail') renderStudentDetail();
  if (viewName === 'schedules') renderSchedules();
  if (viewName === 'accounts') renderAccounts();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateBreadcrumb(viewName) {
  const bar = document.getElementById('breadcrumbBar');
  const content = document.getElementById('breadcrumbContent');

  if (viewName === 'home') {
    bar.classList.remove('show');
    return;
  }

  const parts = [`<span class="crumb-link" onclick="navigate('home')">الرئيسية</span>`];

  if (viewName === 'teachers') {
    parts.push(`<span>إدارة المعلمين</span>`);
  } else if (viewName === 'teacher-detail') {
    const t = getTeacher(currentTeacherId);
    parts.push(`<span class="crumb-link" onclick="navigate('teachers')">إدارة المعلمين</span>`);
    parts.push(`<span>${t ? escapeHtml(t.name) : 'ملف المعلم'}</span>`);
  } else if (viewName === 'student-detail') {
    const t = getTeacher(currentTeacherId);
    const s = getStudent(currentTeacherId, currentStudentId);
    parts.push(`<span class="crumb-link" onclick="navigate('teachers')">إدارة المعلمين</span>`);
    parts.push(`<span class="crumb-link" onclick="navigate('teacher-detail', {teacherId:'${currentTeacherId}'})">${t ? escapeHtml(t.name) : 'المعلم'}</span>`);
    parts.push(`<span>${s ? escapeHtml(s.name) : 'ملف الطالب'}</span>`);
  } else if (viewName === 'schedules') {
    parts.push(`<span>مواعيد اليوم وغداً</span>`);
  } else if (viewName === 'accounts') {
    parts.push(`<span>الحسابات وتقفيل الشهر</span>`);
  }

  content.innerHTML = parts.join(`<span class="crumb-sep">/</span>`);
  bar.classList.add('show');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// النوافذ المنبثقة
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

window.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) e.target.classList.remove('open');
});

// تعبئة قوائم الشهور والسنوات
function populateMonthYearSelects() {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const monthSelects = [document.getElementById('pay-month'), document.getElementById('accMonth')];
  monthSelects.forEach(sel => {
    sel.innerHTML = MONTH_NAMES.map((m, i) =>
      `<option value="${i + 1}" ${i + 1 === curMonth ? 'selected' : ''}>${i + 1} - ${m}</option>`
    ).join('');
  });

  const years = [];
  for (let y = 2026; y <= Math.max(2035, curYear + 5); y++) years.push(y);

  const yearSelects = [document.getElementById('pay-year'), document.getElementById('accYear')];
  yearSelects.forEach(sel => {
    sel.innerHTML = years.map(y =>
      `<option value="${y}" ${y === curYear ? 'selected' : ''}>${y}</option>`
    ).join('');
  });

  document.getElementById('pay-date').value = now.toISOString().split('T')[0];
}

// 1. الرئيسية
function renderHome() {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const allStudents = getAllStudentsFlat();
  let collected = 0;
  allStudents.forEach(({ student }) => {
    collected += getStudentPaidForMonth(student, curMonth, curYear);
  });

  document.getElementById('stat-teachers').textContent = state.teachers.length;
  document.getElementById('stat-students').textContent = allStudents.length;
  document.getElementById('stat-collected').textContent = formatMoney(collected);
  document.getElementById('stat-month').textContent = `${String(curMonth).padStart(2, '0')}/${curYear}`;
}

// 2. المعلمين
function addTeacher(e) {
  e.preventDefault();
  const name = document.getElementById('new-teacher-name').value.trim();
  const phone = document.getElementById('new-teacher-phone').value.trim();
  if (!name) return;

  state.teachers.push({
    id: uid(),
    name,
    phone,
    students: []
  });
  saveData();
  e.target.reset();
  closeModal('addTeacherModal');
  renderTeachers();
  renderHome();
  showToast('تم إضافة المعلم وحفظه بنجاح');
}

function renderTeachers() {
  const container = document.getElementById('teachersList');
  const q = (document.getElementById('teacherSearch').value || '').trim().toLowerCase();

  const list = state.teachers.filter(t =>
    t.name.toLowerCase().includes(q) || (t.phone || '').toLowerCase().includes(q)
  );

  if (!list.length) {
    container.innerHTML = `<div class="empty-state">لا يوجد معلمون مضافون حالياً. اضغط على زر <strong>+ إضافة معلم</strong> للبدء.</div>`;
    return;
  }

  container.innerHTML = list.map(t => `
    <div class="entity-card" onclick="navigate('teacher-detail', { teacherId: '${t.id}' })">
      <div class="entity-title">👨‍🏫 ${escapeHtml(t.name)}</div>
      <div class="entity-meta">رقم المعلم: ${escapeHtml(t.phone || '-')}</div>
      <div class="entity-badges">
        <span class="pill pill-blue">${(t.students || []).length} طالب</span>
      </div>
    </div>
  `).join('');
}

// 3. تفاصيل المعلم وطلابه
function renderTeacherDetail() {
  const t = getTeacher(currentTeacherId);
  if (!t) return navigate('teachers');

  document.getElementById('td-name').textContent = t.name;
  document.getElementById('td-meta').textContent = `رقم المعلم: ${t.phone || '-'} • عدد الطلاب: ${(t.students || []).length}`;
  renderTeacherStudents();
}

function addStudent(e) {
  e.preventDefault();
  const t = getTeacher(currentTeacherId);
  if (!t) return;

  const days = Array.from(document.querySelectorAll('#new-student-days input:checked')).map(c => Number(c.value));

  const student = {
    id: uid(),
    name: document.getElementById('new-student-name').value.trim(),
    phone: document.getElementById('new-student-phone').value.trim(),
    subject: document.getElementById('new-student-subject').value.trim(),
    fee: Number(document.getElementById('new-student-fee').value) || 0,
    time: document.getElementById('new-student-time').value || '',
    days,
    payments: []
  };

  t.students.push(student);
  saveData();
  e.target.reset();
  closeModal('addStudentModal');
  renderTeacherDetail();
  renderHome();
  showToast('تم إضافة الطالب بنجاح');
}

function renderTeacherStudents() {
  const t = getTeacher(currentTeacherId);
  if (!t) return;

  const q = (document.getElementById('studentSearch').value || '').trim().toLowerCase();
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const list = (t.students || []).filter(s =>
    s.name.toLowerCase().includes(q) || (s.phone || '').toLowerCase().includes(q)
  );

  const container = document.getElementById('teacherStudentsList');
  if (!list.length) {
    container.innerHTML = `<div class="empty-state">لا يوجد طلاب مضافون لهذا المعلم بعد. اضغط على <strong>+ إضافة طالب</strong> لإضافة أي عدد من الطلاب.</div>`;
    return;
  }

  container.innerHTML = list.map(s => {
    const paid = getStudentPaidForMonth(s, curMonth, curYear);
    const daysText = (s.days || []).map(d => DAY_NAMES[d]).join('، ') || 'غير محدد';
    const isPaid = s.fee > 0 && paid >= s.fee;
    const badgeClass = isPaid ? 'pill-green' : (paid > 0 ? 'pill-amber' : 'pill-red');
    const badgeText = isPaid ? 'سدد الشهر' : (paid > 0 ? 'سدد جزء' : 'لم يسدد');

    return `
      <div class="entity-card" onclick="navigate('student-detail', { teacherId: '${t.id}', studentId: '${s.id}' })">
        <div class="entity-title">👤 ${escapeHtml(s.name)}</div>
        <div class="entity-meta">الهاتف: ${escapeHtml(s.phone || '-')}</div>
        <div class="entity-meta">المادة: ${escapeHtml(s.subject || 'غير محدد')}</div>
        <div class="entity-meta">المواعيد: ${daysText} ${s.time ? `(${s.time})` : ''}</div>
        <div class="entity-badges">
          <span class="pill pill-blue">الاشتراك: ${formatMoney(s.fee)}</span>
          <span class="pill ${badgeClass}">${badgeText}</span>
        </div>
      </div>
    `;
  }).join('');
}

function deleteCurrentTeacher() {
  const t = getTeacher(currentTeacherId);
  if (!t) return;
  if (!confirm(`هل أنت متأكد من حذف المعلم "${t.name}" وجميع طلابه وبياناتهم المالية؟`)) return;

  state.teachers = state.teachers.filter(item => item.id !== t.id);
  saveData();
  currentTeacherId = null;
  renderHome();
  navigate('teachers');
  showToast('تم حذف المعلم بنجاح');
}

// 4. ملف الطالب والمصروفات
function renderStudentDetail() {
  const t = getTeacher(currentTeacherId);
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!t || !s) return navigate('teachers');

  document.getElementById('sd-name').textContent = s.name;
  document.getElementById('sd-meta').textContent = `تابع للمعلم: ${t.name} • رقم المعلم: ${t.phone || '-'}`;

  document.getElementById('sp-name').value = s.name || '';
  document.getElementById('sp-phone').value = s.phone || '';
  document.getElementById('sp-subject').value = s.subject || '';
  document.getElementById('sp-fee').value = s.fee || '';
  document.getElementById('sp-time').value = s.time || '';

  document.querySelectorAll('#sp-days input').forEach(cb => {
    cb.checked = (s.days || []).includes(Number(cb.value));
  });

  renderStudentPayments();
}

function saveStudentProfile(e) {
  e.preventDefault();
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!s) return;

  s.name = document.getElementById('sp-name').value.trim();
  s.phone = document.getElementById('sp-phone').value.trim();
  s.subject = document.getElementById('sp-subject').value.trim();
  s.fee = Number(document.getElementById('sp-fee').value) || 0;
  s.time = document.getElementById('sp-time').value || '';
  s.days = Array.from(document.querySelectorAll('#sp-days input:checked')).map(c => Number(c.value));

  saveData();
  renderStudentDetail();
  showToast('تم حفظ بيانات الطالب ومواعيده');
}

function addStudentPayment(e) {
  e.preventDefault();
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!s) return;

  const amount = Number(document.getElementById('pay-amount').value);
  const month = Number(document.getElementById('pay-month').value);
  const year = Number(document.getElementById('pay-year').value);
  const date = document.getElementById('pay-date').value;
  const note = document.getElementById('pay-note').value.trim();
  const remInput = document.getElementById('pay-remaining').value;

  const alreadyPaid = getStudentPaidForMonth(s, month, year);
  const remaining = remInput !== ''
    ? Number(remInput)
    : Math.max(0, (Number(s.fee) || 0) - (alreadyPaid + amount));

  s.payments = s.payments || [];
  s.payments.push({
    id: uid(),
    amount,
    remaining,
    month,
    year,
    date,
    note
  });

  saveData();
  document.getElementById('pay-amount').value = '';
  document.getElementById('pay-remaining').value = '';
  document.getElementById('pay-note').value = '';
  renderStudentPayments();
  renderHome();
  showToast('تم حفظ الدفعة في جدول المصروفات');
}

function renderStudentPayments() {
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!s) return;

  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const totalAll = (s.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const paidCurMonth = getStudentPaidForMonth(s, curMonth, curYear);
  const remCurMonth = Math.max(0, (Number(s.fee) || 0) - paidCurMonth);

  document.getElementById('sd-total-paid').textContent = formatMoney(totalAll);
  document.getElementById('sd-current-remaining').textContent = formatMoney(remCurMonth);

  const tbody = document.getElementById('studentPaymentsTable');
  const sorted = [...(s.payments || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  if (!sorted.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">لا توجد دفعات مسجلة لهذا الطالب بعد.</td></tr>`;
    return;
  }

  tbody.innerHTML = sorted.map(p => `
    <tr>
      <td>${MONTH_NAMES[p.month - 1]} / ${p.year}</td>
      <td><strong style="color:var(--success)">${formatMoney(p.amount)}</strong></td>
      <td>${formatMoney(p.remaining)}</td>
      <td>${formatDateWithDay(p.date)}</td>
      <td>${escapeHtml(p.note || '-')}</td>
      <td><button class="btn-danger-sm" onclick="deletePayment('${p.id}')">حذف</button></td>
    </tr>
  `).join('');
}

function deletePayment(paymentId) {
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!s) return;
  if (!confirm('هل تريد حذف هذه الدفعة من السجل؟')) return;

  s.payments = (s.payments || []).filter(p => p.id !== paymentId);
  saveData();
  renderStudentPayments();
  renderHome();
  showToast('تم حذف الدفعة');
}

function deleteCurrentStudent() {
  const t = getTeacher(currentTeacherId);
  const s = getStudent(currentTeacherId, currentStudentId);
  if (!t || !s) return;
  if (!confirm(`هل أنت متأكد من حذف الطالب "${s.name}"؟`)) return;

  t.students = (t.students || []).filter(item => item.id !== s.id);
  saveData();
  renderHome();
  navigate('teacher-detail', { teacherId: t.id });
  showToast('تم حذف الطالب');
}

// 5. مواعيد اليوم وغداً
function renderSchedules() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const todayDay = today.getDay();
  const tomorrowDay = tomorrow.getDay();

  document.getElementById('todayTitle').textContent = `مواعيد اليوم (${DAY_NAMES[todayDay]})`;
  document.getElementById('tomorrowTitle').textContent = `مواعيد غداً (${DAY_NAMES[tomorrowDay]})`;

  const all = getAllStudentsFlat();

  const buildList = (dayIndex) => {
    const items = all
      .filter(({ student }) => (student.days || []).includes(dayIndex))
      .sort((a, b) => (a.student.time || '99:99').localeCompare(b.student.time || '99:99'));

    if (!items.length) {
      return `<div class="empty-state">لا توجد مواعيد مسجلة لهذا اليوم.</div>`;
    }

    return items.map(({ teacher, student }) => `
      <div class="schedule-item" style="cursor:pointer" onclick="navigate('student-detail', { teacherId: '${teacher.id}', studentId: '${student.id}' })">
        <div>
          <strong>${escapeHtml(student.name)}</strong>
          <div class="entity-meta">المعلم: ${escapeHtml(teacher.name)} • ${escapeHtml(student.subject || 'حصة')}</div>
        </div>
        <span class="pill pill-blue">${student.time || 'وقت غير محدد'}</span>
      </div>
    `).join('');
  };

  document.getElementById('todayScheduleList').innerHTML = buildList(todayDay);
  document.getElementById('tomorrowScheduleList').innerHTML = buildList(tomorrowDay);
}

// 6. الحسابات وتقفيل الشهر
function renderAccounts() {
  const month = Number(document.getElementById('accMonth').value);
  const year = Number(document.getElementById('accYear').value);
  const all = getAllStudentsFlat();

  let totalCollected = 0;
  let totalExpected = 0;
  let paidCount = 0;
  let unpaidCount = 0;

  const rows = all.map(({ teacher, student }) => {
    const fee = Number(student.fee) || 0;
    const paid = getStudentPaidForMonth(student, month, year);
    const remaining = Math.max(0, fee - paid);

    totalExpected += fee;
    totalCollected += paid;

    let statusPill = '';
    if (fee > 0 && paid >= fee) {
      paidCount++;
      statusPill = `<span class="pill pill-green">سدد</span>`;
    } else if (paid > 0) {
      paidCount++;
      statusPill = `<span class="pill pill-amber">سدد جزء</span>`;
    } else {
      unpaidCount++;
      statusPill = `<span class="pill pill-red">لم يسدد</span>`;
    }

    return `
      <tr>
        <td><strong>${escapeHtml(student.name)}</strong></td>
        <td>${escapeHtml(teacher.name)}</td>
        <td>${formatMoney(fee)}</td>
        <td><strong style="color:var(--success)">${formatMoney(paid)}</strong></td>
        <td>${formatMoney(remaining)}</td>
        <td>${statusPill}</td>
        <td>
          <button class="btn-outline-sm" onclick="navigate('student-detail', { teacherId: '${teacher.id}', studentId: '${student.id}' })">
            فتح ملف الطالب
          </button>
        </td>
      </tr>
    `;
  });

  document.getElementById('acc-total-collected').textContent = formatMoney(totalCollected);
  document.getElementById('acc-total-expected').textContent = formatMoney(totalExpected);
  document.getElementById('acc-paid-count').textContent = paidCount;
  document.getElementById('acc-unpaid-count').textContent = unpaidCount;

  document.getElementById('accountsTableBody').innerHTML = rows.length
    ? rows.join('')
    : `<tr><td colspan="7" style="text-align:center;color:var(--text-muted)">لا يوجد طلاب مسجلون بعد.</td></tr>`;
}

// نسخ احتياطي واسترجاع البيانات
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `academy-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('تم تحميل النسخة الاحتياطية بنجاح');
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed.teachers)) throw new Error('Invalid');
      state = parsed;
      saveData();
      renderHome();
      navigate('home');
      showToast('تم استرجاع البيانات بنجاح');
    } catch {
      alert('ملف النسخة الاحتياطية غير صالح.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// التشغيل المبدئي
populateMonthYearSelects();
renderHome();