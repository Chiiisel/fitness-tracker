/* ===== 减重追踪器 - 核心逻辑 ===== */

// ===== 方案参数 =====
const PLAN = {
  startWeight: 99, targetWeight: 84, heightCm: 177, age: 26,
  startDate: null, // 首次记录日期自动设为 startDate
  phases: [
    { name: 'Phase 1 · 适应期', weeks: [1,4], calories: 1800, desc: '骨膜炎恢复 + 上肢力量' },
    { name: 'Phase 2 · 加速期', weeks: [5,8], calories: 1700, desc: '渐进增量 + 引入下肢' },
    { name: 'Phase 3 · 冲刺期', weeks: [9,12], calories: 1700, desc: '全面 PPL + HIIT + 足球' }
  ],
  schedule: {
    1: [ // Phase 1
      { day: '周一', type: '💪 上肢力量', detail: '卧推/划船/肩推/核心 · 45min', color: 'purple' },
      { day: '周二', type: '🚶 主动恢复', detail: '步行 8000 步 + 拉伸', color: 'blue' },
      { day: '周三', type: '🫀 低冲击有氧', detail: '椭圆机/游泳/骑行 Zone2 · 35min', color: 'green' },
      { day: '周四', type: '💪 上肢力量', detail: '卧推/划船/肩推/核心 · 45min', color: 'purple' },
      { day: '周五', type: '🚶 主动恢复', detail: '步行 + 泡沫轴（禁止足球）', color: 'blue' },
      { day: '周六', type: '🫀 低冲击有氧', detail: '椭圆机/游泳/骑行 Zone2 · 35min', color: 'green' },
      { day: '周日', type: '😴 全休', detail: '放松恢复', color: 'orange' }
    ],
    2: [ // Phase 2
      { day: '周一', type: '💪 上肢推', detail: '胸/肩/三头 · 45min', color: 'purple' },
      { day: '周二', type: '🦵 下肢(轻)', detail: '腿举/RDL/臀桥 · 40min', color: 'orange' },
      { day: '周三', type: '🫀 有氧 Zone2', detail: '35min · HR 115-135', color: 'green' },
      { day: '周四', type: '💪 上肢拉', detail: '背/二头 · 45min', color: 'purple' },
      { day: '周五', type: '⚽ 足球', detail: 'W5-6半场 / W7起全场', color: 'green' },
      { day: '周六', type: '🫀 有氧(选)', detail: '30min 或 全休', color: 'blue' },
      { day: '周日', type: '😴 全休', detail: '主动恢复', color: 'orange' }
    ],
    3: [ // Phase 3
      { day: '周一', type: '💪 推(胸肩三)', detail: '推类动作 · 50min', color: 'purple' },
      { day: '周二', type: '💪 拉(背二)', detail: '拉类动作 · 50min', color: 'purple' },
      { day: '周三', type: '🔥 HIIT', detail: '战绳/壶铃/划船机 · 25min', color: 'orange' },
      { day: '周四', type: '🦵 腿日', detail: '深蹲/分腿蹲/臀推 · RPE7', color: 'orange' },
      { day: '周五', type: '⚽ 足球', detail: '全场比赛', color: 'green' },
      { day: '周六', type: '🫀 有氧 Zone2', detail: '35min · 恢复性', color: 'green' },
      { day: '周日', type: '😴 全休', detail: '放松恢复', color: 'blue' }
    ]
  }
};

// ===== 数据层 =====
const DB = {
  _key: 'fitness_tracker_data',
  load() {
    try { return JSON.parse(localStorage.getItem(this._key)) || { records: [], trainChecks: {} }; }
    catch { return { records: [], trainChecks: {} }; }
  },
  save(data) { localStorage.setItem(this._key, JSON.stringify(data)); },
  getRecords() { return this.load().records.sort((a,b) => a.date.localeCompare(b.date)); },
  addRecord(rec) {
    const data = this.load();
    const idx = data.records.findIndex(r => r.date === rec.date);
    if (idx >= 0) data.records[idx] = rec; else data.records.push(rec);
    this.save(data);
  },
  deleteRecord(date) {
    const data = this.load();
    data.records = data.records.filter(r => r.date !== date);
    this.save(data);
  },
  getTrainChecks() { return this.load().trainChecks || {}; },
  setTrainCheck(key, val) {
    const data = this.load();
    if (!data.trainChecks) data.trainChecks = {};
    data.trainChecks[key] = val;
    this.save(data);
  },
  exportJSON() { return JSON.stringify(this.load(), null, 2); },
  importJSON(json) {
    const data = JSON.parse(json);
    if (data.records) { this.save(data); return true; }
    return false;
  },
  clear() { localStorage.removeItem(this._key); }
};

// ===== 工具函数 =====
function today() { return new Date().toISOString().slice(0,10); }
function dayOfWeek(dateStr) { return ['周日','周一','周二','周三','周四','周五','周六'][new Date(dateStr).getDay()]; }
function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

function getStartDate() {
  const recs = DB.getRecords();
  return recs.length > 0 ? recs[0].date : today();
}

function getCurrentWeek() {
  const start = getStartDate();
  return Math.max(1, Math.ceil((daysBetween(start, today()) + 1) / 7));
}

function getCurrentPhase() {
  const w = getCurrentWeek();
  if (w <= 4) return 1;
  if (w <= 8) return 2;
  return 3;
}

function getPhaseInfo() { return PLAN.phases[getCurrentPhase() - 1]; }

function getLatestWeight() {
  const recs = DB.getRecords();
  return recs.length > 0 ? recs[recs.length - 1].weight : PLAN.startWeight;
}

function get7DayAvg() {
  const recs = DB.getRecords().filter(r => r.weight);
  if (recs.length === 0) return null;
  const last7 = recs.slice(-7);
  return (last7.reduce((s, r) => s + r.weight, 0) / last7.length).toFixed(1);
}

// ===== Toast =====
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type + ' show';
  setTimeout(() => el.classList.remove('show'), 2500);
}

// ===== 标签页切换 =====
let currentTab = 'dashboard';
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-page').forEach(p => p.classList.toggle('active', p.id === 'page-' + tab));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.tab === tab));
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'record') initRecordForm();
  if (tab === 'chart') renderCharts();
  if (tab === 'schedule') renderSchedule();
  if (tab === 'settings') renderSettings();
}

// ===== 仪表盘 =====
function renderDashboard() {
  const phase = getPhaseInfo();
  const latest = getLatestWeight();
  const lost = PLAN.startWeight - latest;
  const remaining = latest - PLAN.targetWeight;
  const totalDays = 84;
  const elapsed = daysBetween(getStartDate(), today());
  const daysLeft = Math.max(0, totalDays - elapsed);
  const progress = Math.min(100, (lost / (PLAN.startWeight - PLAN.targetWeight)) * 100);
  const avg7 = get7DayAvg();
  const weekNum = getCurrentWeek();

  document.getElementById('header-phase').textContent = `W${weekNum} · Phase ${getCurrentPhase()}`;

  document.getElementById('dashboard-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card purple">
        <div class="stat-label">当前体重</div>
        <div class="stat-value">${latest.toFixed(1)}<span class="stat-unit">kg</span></div>
        ${avg7 ? `<div class="stat-sub">7日均线 ${avg7} kg</div>` : ''}
      </div>
      <div class="stat-card green">
        <div class="stat-label">已减</div>
        <div class="stat-value">${lost >= 0 ? '-' : '+'}${Math.abs(lost).toFixed(1)}<span class="stat-unit">kg</span></div>
        <div class="stat-sub">目标 -${(PLAN.startWeight - PLAN.targetWeight).toFixed(0)} kg</div>
      </div>
      <div class="stat-card orange">
        <div class="stat-label">剩余天数</div>
        <div class="stat-value">${daysLeft}<span class="stat-unit">天</span></div>
        <div class="stat-sub">还需减 ${remaining.toFixed(1)} kg</div>
      </div>
      <div class="stat-card blue">
        <div class="stat-label">今日热量目标</div>
        <div class="stat-value">${phase.calories}<span class="stat-unit">kcal</span></div>
        <div class="stat-sub">${phase.name}</div>
      </div>
    </div>
    <div class="progress-wrap">
      <div class="progress-label"><span>总进度</span><span>${progress.toFixed(0)}%</span></div>
      <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
    </div>
    <div class="card">
      <div class="card-title">📋 当前阶段</div>
      <div style="font-size:1rem;font-weight:600;margin-bottom:4px">${phase.name}</div>
      <div style="font-size:0.85rem;color:var(--text-secondary)">${phase.desc}</div>
      <div style="font-size:0.8rem;color:var(--text-muted);margin-top:8px">
        宏量目标：蛋白质 150g · 脂肪 58g · 碳水 157g
      </div>
    </div>
    ${renderRecentRecords()}
  `;
}

function renderRecentRecords() {
  const recs = DB.getRecords().slice(-5).reverse();
  if (recs.length === 0) return `<div class="empty-state"><div class="emoji">📝</div><p>还没有记录，点击下方「记录」开始吧</p></div>`;
  let html = '<div class="card"><div class="card-title">📊 最近记录</div>';
  recs.forEach(r => {
    const stars = '⭐'.repeat(r.diet || 0);
    html += `<div class="record-item">
      <div class="record-date">${r.date.slice(5)}<br><span style="font-size:0.65rem;color:var(--text-muted)">${dayOfWeek(r.date)}</span></div>
      <div class="record-info">
        <div class="record-weight">${r.weight} kg</div>
        <div class="record-meta">${r.training || '—'} ${stars ? '· ' + stars : ''} ${r.steps ? '· ' + r.steps + '步' : ''}</div>
      </div>
    </div>`;
  });
  html += '</div>';
  return html;
}

// ===== 记录表单 =====
function initRecordForm() {
  const todayRecs = DB.getRecords().find(r => r.date === today());
  const form = document.getElementById('record-form');
  if (!form) return;
  document.getElementById('rec-date').value = today();
  if (todayRecs) {
    document.getElementById('rec-weight').value = todayRecs.weight || '';
    document.getElementById('rec-waist').value = todayRecs.waist || '';
    document.getElementById('rec-sleep').value = todayRecs.sleep || '';
    document.getElementById('rec-steps').value = todayRecs.steps || '';
    document.getElementById('rec-hrv').value = todayRecs.hrv || '';
    document.getElementById('rec-hr').value = todayRecs.hr || '';
    document.getElementById('rec-training').value = todayRecs.training || '';
    document.getElementById('rec-rpe').value = todayRecs.rpe || '5';
    document.getElementById('rec-note').value = todayRecs.note || '';
    setDietStars(todayRecs.diet || 0);
  } else {
    form.reset();
    document.getElementById('rec-date').value = today();
    document.getElementById('rec-rpe').value = '5';
    setDietStars(0);
  }
  updateRpeLabel();
}

let dietScore = 0;
function setDietStars(n) {
  dietScore = n;
  document.querySelectorAll('.star-btn').forEach((b, i) => b.classList.toggle('active', i < n));
}

function updateRpeLabel() {
  const v = document.getElementById('rec-rpe').value;
  const labels = ['','极轻松','很轻松','轻松','较轻松','适中','较费力','费力','很费力','极费力','极限'];
  document.getElementById('rpe-label').textContent = `RPE ${v} · ${labels[v] || ''}`;
}

function saveRecord() {
  const weight = parseFloat(document.getElementById('rec-weight').value);
  if (!weight || weight < 40 || weight > 200) { showToast('请输入有效体重', 'error'); return; }

  const rec = {
    date: document.getElementById('rec-date').value,
    weight,
    waist: parseFloat(document.getElementById('rec-waist').value) || null,
    sleep: parseFloat(document.getElementById('rec-sleep').value) || null,
    steps: parseInt(document.getElementById('rec-steps').value) || null,
    hrv: parseInt(document.getElementById('rec-hrv').value) || null,
    hr: parseInt(document.getElementById('rec-hr').value) || null,
    training: document.getElementById('rec-training').value,
    rpe: parseInt(document.getElementById('rec-rpe').value) || null,
    diet: dietScore,
    note: document.getElementById('rec-note').value.trim()
  };

  DB.addRecord(rec);
  showToast('✅ 记录已保存');
  renderDashboard();
}

// ===== 图表 =====
let weightChart = null, waistChart = null;

function renderCharts() {
  const recs = DB.getRecords();
  if (recs.length < 2) {
    document.getElementById('chart-content').innerHTML = '<div class="empty-state"><div class="emoji">📈</div><p>至少需要2天数据才能展示趋势</p></div>';
    return;
  }

  const labels = recs.map(r => r.date.slice(5));
  const weights = recs.map(r => r.weight);
  
  // 7日移动均线
  const ma7 = weights.map((_, i) => {
    const start = Math.max(0, i - 6);
    const slice = weights.slice(start, i + 1);
    return (slice.reduce((a,b) => a+b, 0) / slice.length).toFixed(1);
  });

  const waists = recs.map(r => r.waist).filter(w => w);
  const waistLabels = recs.filter(r => r.waist).map(r => r.date.slice(5));

  const chartOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#9a9ab0', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#5a5a70', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
      y: { ticks: { color: '#5a5a70', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.04)' } }
    }
  };

  document.getElementById('chart-content').innerHTML = `
    <div class="card">
      <div class="card-title">⚖️ 体重趋势</div>
      <div class="chart-wrap"><canvas id="weightCanvas"></canvas></div>
    </div>
    ${waists.length >= 2 ? `<div class="card"><div class="card-title">📏 腰围趋势</div><div class="chart-wrap"><canvas id="waistCanvas"></canvas></div></div>` : ''}
    ${renderStatsCards(recs)}
  `;

  // Weight chart
  const wCtx = document.getElementById('weightCanvas').getContext('2d');
  if (weightChart) weightChart.destroy();
  weightChart = new Chart(wCtx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: '体重 (kg)', data: weights, borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.1)', tension: 0.3, pointRadius: 3, borderWidth: 2, fill: true },
        { label: '7日均线', data: ma7, borderColor: '#f59e0b', borderDash: [5,5], tension: 0.3, pointRadius: 0, borderWidth: 1.5, fill: false }
      ]
    },
    options: { ...chartOpts, scales: { ...chartOpts.scales, y: { ...chartOpts.scales.y, suggestedMin: PLAN.targetWeight - 2, suggestedMax: PLAN.startWeight + 1 } } }
  });

  // Waist chart
  if (waists.length >= 2) {
    const waistCtx = document.getElementById('waistCanvas').getContext('2d');
    if (waistChart) waistChart.destroy();
    waistChart = new Chart(waistCtx, {
      type: 'line',
      data: { labels: waistLabels, datasets: [{ label: '腰围 (cm)', data: waists, borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.1)', tension: 0.3, pointRadius: 3, borderWidth: 2, fill: true }] },
      options: chartOpts
    });
  }
}

function renderStatsCards(recs) {
  const totalDays = recs.length;
  const trainDays = recs.filter(r => r.training && r.training !== '休息').length;
  const avgDiet = recs.filter(r => r.diet).length > 0 ? (recs.filter(r => r.diet).reduce((s, r) => s + r.diet, 0) / recs.filter(r => r.diet).length).toFixed(1) : '—';
  const avgSleep = recs.filter(r => r.sleep).length > 0 ? (recs.filter(r => r.sleep).reduce((s, r) => s + r.sleep, 0) / recs.filter(r => r.sleep).length).toFixed(1) : '—';
  
  return `<div class="card"><div class="card-title">📊 统计摘要</div>
    <div class="stats-grid">
      <div class="stat-card purple"><div class="stat-label">记录天数</div><div class="stat-value">${totalDays}</div></div>
      <div class="stat-card green"><div class="stat-label">训练天数</div><div class="stat-value">${trainDays}</div></div>
      <div class="stat-card orange"><div class="stat-label">平均饮食评分</div><div class="stat-value">${avgDiet}<span class="stat-unit">/ 5</span></div></div>
      <div class="stat-card blue"><div class="stat-label">平均睡眠</div><div class="stat-value">${avgSleep}<span class="stat-unit">h</span></div></div>
    </div>
  </div>`;
}

// ===== 训练课表 =====
function renderSchedule() {
  const phase = getCurrentPhase();
  const phaseInfo = getPhaseInfo();
  const schedule = PLAN.schedule[phase];
  const todayDow = dayOfWeek(today());
  const weekKey = `w${getCurrentWeek()}`;
  const checks = DB.getTrainChecks();

  let html = `<div class="card"><div class="card-title">🗓️ ${phaseInfo.name} · 本周课表</div>`;
  schedule.forEach((item, i) => {
    const isToday = item.day === todayDow;
    const checkKey = `${weekKey}_${i}`;
    const isDone = checks[checkKey];
    html += `
      <div class="schedule-day ${isToday ? 'today' : ''} ${isDone ? 'done' : ''}">
        <div class="day-name">${item.day}</div>
        <div class="day-content">
          <div class="day-type">${item.type}</div>
          <div class="day-detail">${item.detail}</div>
        </div>
        <button class="day-check ${isDone ? 'checked' : ''}" onclick="toggleTrainCheck('${checkKey}', this)">✓</button>
      </div>`;
  });
  html += '</div>';

  // 训练动作参考
  html += renderExerciseRef(phase);
  document.getElementById('schedule-content').innerHTML = html;
}

function toggleTrainCheck(key, btn) {
  const isChecked = btn.classList.toggle('checked');
  btn.closest('.schedule-day').classList.toggle('done', isChecked);
  DB.setTrainCheck(key, isChecked);
}

function renderExerciseRef(phase) {
  if (phase === 1) {
    return `<div class="card"><div class="card-title">📝 上肢力量参考</div>
      <div style="font-size:0.8rem;color:var(--text-secondary);line-height:1.8">
      • 哑铃/杠铃卧推 4×8-10 休90s RPE7-8<br>
      • 坐姿划船 4×10-12 休75s RPE7<br>
      • 哑铃肩推 3×10-12 休75s RPE7<br>
      • 高位下拉 3×10-12 休75s RPE7-8<br>
      • 锤式弯举 3×12 休60s RPE6-7<br>
      • 绳索下压 3×12-15 休60s RPE6-7<br>
      • Dead Bug 3×10/侧 休45s RPE6
      </div></div>`;
  }
  return `<div class="card"><div class="card-title">📝 训练动作参考</div>
    <div style="font-size:0.8rem;color:var(--text-secondary);line-height:1.8">
    详细动作请参考减重方案中的 Phase ${phase} 训练表
    </div></div>`;
}

// ===== 设置 =====
function renderSettings() {
  const recs = DB.getRecords();
  document.getElementById('settings-content').innerHTML = `
    <div class="card">
      <div class="card-title">💾 数据管理</div>
      <p style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:16px">共 ${recs.length} 条记录</p>
      <div class="btn-group">
        <button class="btn btn-outline btn-sm" onclick="exportData()">导出 JSON</button>
        <button class="btn btn-outline btn-sm" onclick="document.getElementById('import-input').click()">导入 JSON</button>
      </div>
      <input type="file" id="import-input" accept=".json" style="display:none" onchange="importData(event)">
      <div style="margin-top:16px">
        <button class="btn btn-danger btn-sm" onclick="showClearModal()">清除所有数据</button>
      </div>
    </div>
    <div class="card">
      <div class="card-title">📋 方案参数</div>
      <div style="font-size:0.85rem;color:var(--text-secondary);line-height:2">
        起始体重：${PLAN.startWeight} kg<br>
        目标体重：${PLAN.targetWeight} kg<br>
        开始日期：${getStartDate()}<br>
        当前周次：第 ${getCurrentWeek()} 周<br>
        当前阶段：${getPhaseInfo().name}
      </div>
    </div>
    <div class="card">
      <div class="card-title">ℹ️ 使用说明</div>
      <div style="font-size:0.8rem;color:var(--text-secondary);line-height:1.8">
        • iOS：Safari 打开 → 分享按钮 → 添加到主屏幕<br>
        • 数据存储在浏览器本地，建议定期导出备份<br>
        • 每天早晨空腹称重并记录<br>
        • 每周一测量腰围（肚脐水平）
      </div>
    </div>
    ${renderAllRecords()}
  `;
}

function renderAllRecords() {
  const recs = DB.getRecords().slice().reverse();
  if (recs.length === 0) return '';
  let html = '<div class="card"><div class="card-title">📜 全部记录</div>';
  recs.forEach(r => {
    html += `<div class="record-item">
      <div class="record-date">${r.date.slice(5)}<br><span style="font-size:0.65rem;color:var(--text-muted)">${dayOfWeek(r.date)}</span></div>
      <div class="record-info">
        <div class="record-weight">${r.weight} kg ${r.waist ? '· ' + r.waist + 'cm' : ''}</div>
        <div class="record-meta">${r.training || '—'} · ${'⭐'.repeat(r.diet||0)} ${r.sleep ? '· 睡' + r.sleep + 'h' : ''}</div>
      </div>
      <button class="record-delete" onclick="deleteRec('${r.date}')">✕</button>
    </div>`;
  });
  html += '</div>';
  return html;
}

function deleteRec(date) {
  if (confirm(`确认删除 ${date} 的记录？`)) {
    DB.deleteRecord(date);
    showToast('已删除');
    renderSettings();
  }
}

// ===== 数据导入导出 =====
function exportData() {
  const json = DB.exportJSON();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `fitness-data-${today()}.json`;
  a.click(); URL.revokeObjectURL(url);
  showToast('✅ 导出成功');
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      if (DB.importJSON(reader.result)) {
        showToast('✅ 导入成功');
        renderDashboard();
        renderSettings();
      } else { showToast('文件格式错误', 'error'); }
    } catch { showToast('导入失败', 'error'); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function showClearModal() {
  document.getElementById('clear-modal').classList.add('show');
}

function closeClearModal() {
  document.getElementById('clear-modal').classList.remove('show');
}

function confirmClear() {
  DB.clear();
  closeClearModal();
  showToast('✅ 数据已清除');
  renderDashboard();
  renderSettings();
}

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => {
  // PWA
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  switchTab('dashboard');
});
