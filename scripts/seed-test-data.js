(() => {
  if (location.host !== '127.0.0.1:8082') throw new Error(`Test data only goes to 127.0.0.1:8082, not ${location.host}`);
  const DAY = 864e5;
  const now = Date.now();
  const pad = (n) => String(n).padStart(2, '0');
  const key = (t) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const today = key(now);
  const dayAgo = (n) => key(now - n * DAY);
  const at = (k, hm) => new Date(`${k}T${hm}:00`).getTime();
  const load = (c) => JSON.parse(localStorage.getItem(`momentum:docs:${c}`) || '{}');
  const save = (c, o) => localStorage.setItem(`momentum:docs:${c}`, JSON.stringify(o));
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

  const settings = JSON.parse(localStorage.getItem('momentum:meta:settings') || '{}');
  Object.assign(settings, {
    onboarded: true,
    introSeen: true,
    setupComplete: true,
    userName: settings.userName || 'Soso',
    tools: ['training', 'meds', 'nutrition', 'focus', 'wealth', 'social', 'trading', 'recovery'],
  });
  localStorage.setItem('momentum:meta:settings', JSON.stringify(settings));

  const meds = load('meds');
  const doseLogs = load('doseLogs');
  const start = dayAgo(14);
  const medBase = { product: '', instructions: '', intervalDays: 2, weekdays: [], endDate: '', doctor: '', notes: '', status: 'active', confirmed: true, remindersEnabled: true, snoozeMin: 15, seedHint: '' };
  const med = (id, name, kind, dose, unit, meal, times, extra, order) => {
    const m = { ...medBase, id, name, kind, dose, unit, meal, times, frequency: 'daily', startDate: start, createdAt: at(start, '08:00'), order, ...extra };
    m.schedules = [{ from: start, fromTime: '00:00', off: false, times, frequency: 'daily', weekdays: [], intervalDays: 2, ...(m.windowEnds ? { windowEnds: m.windowEnds } : {}) }];
    meds[id] = m;
    return m;
  };
  const medList = [
    med('t-euthyrox', 'Euthyrox (test)', 'rx', '50', 'mcg', 'before', ['07:00'], {}, 10),
    med('t-omega', 'Omega-3 (test)', 'supplement', '1', 'capsule', 'with', ['13:00'], {}, 11),
    med('t-vitd', 'Vitamin D (test)', 'vitamin', '2000', 'IU', 'after', ['09:00'], { windowEnds: { '09:00': '12:00' } }, 12),
    med('t-mag', 'Magnesium (test)', 'supplement', '200', 'mg', 'any', ['21:30'], { onTimeMin: 15 }, 13),
    med('t-eye', 'Eye drops (test)', 'drops', '1', 'drop', 'any', ['08:00', '20:00'], {}, 14),
    med('t-allergy', 'Allergy pill (test)', 'otc', '10', 'mg', 'any', ['00:00'], { windowEnds: { '00:00': '23:59' }, remindAt: '20:00' }, 15),
    med('t-voltaren', 'Voltaren (test)', 'ointment', '1', 'application', 'any', ['17:00'], { windowEnds: { '17:00': '23:59' } }, 16),
  ];
  const reasons = ['Ran out', 'Left it at work', 'Forgot them at home'];
  let reasonIndex = 0;
  for (const m of medList) {
    for (let i = 14; i >= 0; i--) {
      const d = dayAgo(i);
      for (const t of m.times) {
        const scheduled = at(d, t);
        if (scheduled > now || (i === 0 && rnd() < 0.5)) continue;
        const r = rnd();
        if (r < 0.08) continue;
        const id = `${m.id}|${d}|${t}`;
        const base = { id, medId: m.id, date: d, time: t, snoozeUntil: null, medName: m.name, dose: m.dose, unit: m.unit };
        if (r < 0.15) {
          doseLogs[id] = { ...base, status: 'skipped', takenAt: null, recordedAt: scheduled, skipReason: reasons[reasonIndex++ % 3] };
          continue;
        }
        const offset = t === '00:00' ? 600 + Math.round(rnd() * 600) : r < 0.3 ? -50 : r < 0.45 ? 75 : Math.round(rnd() * 20 - 5);
        const takenAt = Math.min(scheduled + offset * 60000, now);
        doseLogs[id] = { ...base, status: 'taken', takenAt, recordedAt: takenAt };
      }
    }
  }
  save('meds', meds);
  save('doseLogs', doseLogs);

  const habits = load('habits');
  const habitLogs = load('habitLogs');
  const habit = (id, name, icon, target, unit, extra, order) => (habits[id] = { id, name, icon, target, unit, reminder: '', notes: '', archived: false, order, createdAt: at(dayAgo(20), '08:00'), ...extra });
  const habitList = [
    habit('t-water', 'Drink water (test)', 'water-outline', 8, 'glasses', {}, 0),
    habit('t-meditate', 'Meditate (test)', 'leaf-outline', 10, 'min', {}, 1),
    habit('t-read', 'Read (test)', 'book-outline', 20, 'pages', {}, 2),
    habit('t-nosugar', 'No sugar (test)', 'ice-cream-outline', null, '', {}, 3),
    habit('t-gym', 'Gym (test)', 'barbell-outline', null, '', { period: 'week', timesPerPeriod: 3 }, 4),
  ];
  for (const h of habitList) {
    for (let i = 14; i >= 0; i--) {
      const d = dayAgo(i);
      const r = rnd();
      if (r < 0.25 || (h.period === 'week' && r < 0.55)) continue;
      const value = h.target ? Math.max(1, Math.round(h.target * (0.5 + rnd() * 0.7))) : 1;
      const id = `${h.id}|${d}`;
      habitLogs[id] = { id, habitId: h.id, date: d, value, done: h.target ? value >= h.target : true, note: '' };
    }
  }
  save('habits', habits);
  save('habitLogs', habitLogs);

  const activities = load('activities');
  const activityLogs = load('activityLogs');
  const activity = (id, title, kind, weekday, time, duration) => (activities[id] = { id, title, kind, weekday, date: null, time, duration, optional: false, notes: '', exerciseIds: [], archived: false, createdAt: at(dayAgo(20), '08:00') });
  const activityList = [
    activity('t-upper', 'Upper body (test)', 'upper', 0, '19:00', 50),
    activity('t-run', 'Easy run (test)', 'run', 1, '07:30', 30),
    activity('t-lower', 'Lower body (test)', 'lower', 3, '19:00', 50),
    activity('t-swim', 'Swim (test)', 'swim', 5, '10:00', 45),
    activity('t-yoga', 'Yoga (test)', 'yoga', 6, '18:00', 30),
  ];
  for (let i = 14; i >= 1; i--) {
    const d = dayAgo(i);
    const weekday = (new Date(at(d, '12:00')).getDay() + 6) % 7;
    for (const a of activityList) {
      if (a.weekday !== weekday) continue;
      const id = `${a.id}|${d}`;
      activityLogs[id] = { id, activityId: a.id, date: d, status: rnd() < 0.8 ? 'done' : 'skipped', workoutId: null, at: at(d, a.time) + a.duration * 60000 };
    }
  }
  save('activities', activities);
  save('activityLogs', activityLogs);

  const focus = load('focusSessions');
  const focusTasks = ['Write report', 'Code review', 'Plan the week', 'Deep work', 'Email inbox'];
  for (let i = 10; i >= 0; i--) {
    const count = i === 0 ? 1 : Math.floor(rnd() * 3);
    for (let k = 0; k < count; k++) {
      const startedAt = at(dayAgo(i), `${pad(9 + k * 3)}:00`);
      if (startedAt > now) continue;
      const minutes = [25, 25, 45, 50, 90][Math.floor(rnd() * 5)];
      const id = `t-focus-${i}-${k}`;
      focus[id] = { id, date: dayAgo(i), startedAt, minutes, task: focusTasks[(i + k) % 5], completed: rnd() < 0.85, plannedMin: minutes, endedAt: startedAt + minutes * 60000, mode: minutes <= 25 ? 'pomodoro' : 'deep' };
    }
  }
  save('focusSessions', focus);

  const topics = load('learnTopics');
  [
    ['lt-trading', 'Trading', 'trending-up', 'wealth', 180, true],
    ['lt-english', 'English', 'language', 'info', 150, false],
    ['lt-programming', 'Programming', 'code-slash', 'learn', 300, false],
    ['lt-guitar', 'Guitar (test)', 'musical-notes', 'social', 90, false],
    ['lt-math', 'Math (test)', 'calculator', 'accent', 60, false],
    ['lt-reading', 'Reading (test)', 'book', 'focus', 120, false],
  ].forEach(([id, name, icon, color, weeklyGoalMin, journal], i) => {
    topics[id] = { id, name, icon, color, weeklyGoalMin, journal, order: i, createdAt: now - 20 * DAY + i };
  });
  save('learnTopics', topics);
  const learnSessions = load('learnSessions');
  [
    ['lt-trading', 0, 30, 'Support & resistance'],
    ['lt-trading', 2, 45, 'Risk management'],
    ['lt-trading', 5, 40, 'Candlestick patterns'],
    ['lt-english', 1, 25, 'Phrasal verbs'],
    ['lt-english', 3, 30, 'Listening practice'],
    ['lt-english', 9, 20, 'Past tense'],
    ['lt-programming', 0, 60, 'TypeScript generics'],
    ['lt-programming', 1, 90, 'React Native layout'],
    ['lt-programming', 4, 50, 'SQL joins'],
    ['lt-guitar', 2, 20, 'Chords G C D'],
    ['lt-math', 12, 30, 'Probability'],
  ].forEach(([topicId, ago, minutes, topic], i) => {
    const t = now - ago * DAY - 3600e3;
    const id = `ls-test-${i}`;
    learnSessions[id] = { id, topicId, date: key(t), minutes, topic, notes: '', createdAt: t };
  });
  save('learnSessions', learnSessions);

  const recoveries = load('recoveries');
  const urgeLogs = load('urgeLogs');
  recoveries['t-smoking'] = {
    id: 't-smoking', name: '\u10e1\u10d8\u10d2\u10d0\u10e0\u10d4\u10e2\u10d8 (test)', icon: 'logo-no-smoking', color: 'info', startedAt: now - 25 * DAY,
    reasons: ['\u10ef\u10d0\u10dc\u10db\u10e0\u10d7\u10d4\u10da\u10dd\u10d1\u10d0 \u10d3\u10d0 \u10e1\u10e3\u10dc\u10d7\u10e5\u10d5\u10d0', '\u10e4\u10e3\u10da\u10d8\u10e1 \u10d3\u10d0\u10d6\u10dd\u10d2\u10d5\u10d0'], alternatives: ['\u10d3\u10d0\u10da\u10d8\u10d4 \u10ed\u10d8\u10e5\u10d0 \u10ec\u10e7\u10d0\u10da\u10d8', '\u10e1\u10d0\u10e6\u10d4\u10ed\u10d8 \u10e0\u10d4\u10d6\u10d8\u10dc\u10d8', '10 \u10e6\u10e0\u10db\u10d0 \u10e9\u10d0\u10e1\u10e3\u10dc\u10d7\u10e5\u10d5\u10d0'],
    customTriggers: ['\u10e7\u10d0\u10d5\u10d0', '\u10ed\u10d0\u10db\u10d8\u10e1 \u10e8\u10d4\u10db\u10d3\u10d4\u10d2', '\u10e1\u10ee\u10d5\u10d4\u10d1\u10d8 \u10d4\u10ec\u10d4\u10d5\u10d8\u10d0\u10dc'], order: 0, kind: 'smoking', perDay: { count: 15, unit: '\u10e6\u10d4\u10e0\u10d8', unitPrice: 0.4 }, createdAt: now - 25 * DAY,
  };
  recoveries['t-skin'] = {
    id: 't-skin', name: '\u10e1\u10d0\u10ee\u10d8\u10e1 \u10ec\u10d5\u10d0\u10da\u10d4\u10d1\u10d0 (test)', icon: 'hand-left', color: 'training', startedAt: now - 15 * DAY,
    reasons: ['\u10e1\u10e3\u10e4\u10d7\u10d0 \u10d9\u10d0\u10dc\u10d8'], alternatives: ['\u10ee\u10d4\u10da\u10d4\u10d1\u10d8 \u10d3\u10d0\u10d8\u10d9\u10d0\u10d5\u10d4: \u10d0\u10dc\u10e2\u10d8\u10e1\u10e2\u10e0\u10d4\u10e1 \u10d1\u10e3\u10e0\u10d7\u10d8', '\u10e1\u10d0\u10e0\u10d9\u10d4\u10e1 \u10db\u10dd\u10e8\u10dd\u10e0\u10d3\u10d8', '\u10e1\u10d0\u10ee\u10d4 \u10d3\u10d0\u10d8\u10d1\u10d0\u10dc\u10d4 \u10d3\u10d0 \u10d9\u10e0\u10d4\u10db\u10d8 \u10ec\u10d0\u10d8\u10e1\u10d5\u10d8'],
    customTriggers: ['\u10e1\u10d0\u10e0\u10d9\u10d4', '\u10d0\u10d1\u10d0\u10d6\u10d0\u10dc\u10d0', '\u10e1\u10d0\u10db\u10e1\u10d0\u10ee\u10e3\u10e0\u10d8\u10e1 \u10db\u10d4\u10e0\u10d4'], order: 1, kind: 'skinPicking', perDay: { minutes: 20 }, createdAt: now - 15 * DAY,
  };
  const urge = (id, recoveryId, daysAgo, hour, relapse, intensity, triggers) => {
    const d = new Date(now - daysAgo * DAY);
    d.setHours(hour, 10, 0, 0);
    const t = d.getTime();
    urgeLogs[id] = { id, recoveryId, at: t, date: key(t), relapse, intensity, triggers, note: '', createdAt: t };
  };
  urge('t-u1', 't-smoking', 22, 9, false, 7, ['\u10e7\u10d0\u10d5\u10d0']);
  urge('t-u2', 't-smoking', 18, 14, true, 9, ['stress', '\u10e1\u10ee\u10d5\u10d4\u10d1\u10d8 \u10d4\u10ec\u10d4\u10d5\u10d8\u10d0\u10dc']);
  urge('t-u3', 't-smoking', 12, 9, false, 6, ['\u10e7\u10d0\u10d5\u10d0']);
  urge('t-u4', 't-smoking', 6, 21, false, 5, ['\u10ed\u10d0\u10db\u10d8\u10e1 \u10e8\u10d4\u10db\u10d3\u10d4\u10d2']);
  urge('t-u5', 't-smoking', 2, 9, false, 4, ['\u10e7\u10d0\u10d5\u10d0', 'stress']);
  urge('t-s1', 't-skin', 13, 22, false, 6, ['\u10e1\u10d0\u10e0\u10d9\u10d4', 'tired']);
  urge('t-s2', 't-skin', 9, 23, true, 8, ['\u10e1\u10d0\u10e0\u10d9\u10d4', 'stress']);
  urge('t-s3', 't-skin', 5, 19, false, 5, ['\u10e1\u10d0\u10db\u10e1\u10d0\u10ee\u10e3\u10e0\u10d8\u10e1 \u10db\u10d4\u10e0\u10d4']);
  urge('t-s4', 't-skin', 1, 22, false, 7, ['\u10d0\u10d1\u10d0\u10d6\u10d0\u10dc\u10d0', 'lateNight']);
  save('recoveries', recoveries);
  save('urgeLogs', urgeLogs);

  const trackers = load('trackers');
  const trackerLogs = load('trackerLogs');
  trackers['t-steps'] = { id: 't-steps', name: 'Steps (test)', icon: 'footsteps', color: 'training', unit: 'k', goal: 8, step: 1, order: 0, archived: false, createdAt: at(dayAgo(20), '08:00') };
  trackers['t-coffee'] = { id: 't-coffee', name: 'Coffee (test)', icon: 'cafe', color: 'wealth', unit: 'cups', goal: 3, step: 1, order: 1, archived: false, createdAt: at(dayAgo(20), '08:00') };
  for (let i = 14; i >= 0; i--) {
    const d = dayAgo(i);
    trackerLogs[`t-steps|${d}`] = { id: `t-steps|${d}`, trackerId: 't-steps', date: d, value: Math.round(3 + rnd() * 9) };
    trackerLogs[`t-coffee|${d}`] = { id: `t-coffee|${d}`, trackerId: 't-coffee', date: d, value: Math.round(1 + rnd() * 3) };
  }
  save('trackers', trackers);
  save('trackerLogs', trackerLogs);

  const socialLogs = load('socialLogs');
  for (let i = 14; i >= 1; i--) {
    const d = dayAgo(i);
    socialLogs[d] = { id: d, date: d, minutes: Math.round(60 + rnd() * 120), pickups: Math.round(40 + rnd() * 60), reflection: '' };
  }
  save('socialLogs', socialLogs);

  const waterLogs = load('waterLogs');
  const meals = load('meals');
  for (let i = 7; i >= 0; i--) {
    const d = dayAgo(i);
    waterLogs[d] = { id: d, date: d, glasses: i === 0 ? 3 : Math.round(4 + rnd() * 5) };
  }
  const meal = (i, slot, time, portions, kcal) => {
    const d = dayAgo(i);
    const id = `t-meal-${d}-${slot}`;
    if (at(d, time) <= now) meals[id] = { id, date: d, slot, time, portions, rating: 2, kcal, note: '', createdAt: at(d, time) };
  };
  for (let i = 3; i >= 0; i--) {
    meal(i, 'breakfast', '08:30', { protein: 1, veg: 0, carbs: 1, fat: 1 }, 450);
    meal(i, 'lunch', '13:30', { protein: 1, veg: 2, carbs: 1, fat: 1 }, 700);
    meal(i, 'dinner', '19:30', { protein: 2, veg: 1, carbs: 1, fat: 1 }, 650);
  }
  save('waterLogs', waterLogs);
  save('meals', meals);

  const tasks = load('tasks');
  [['Call the bank (test)', true, '10:00'], ['Buy groceries (test)', false, ''], ['Pay the electricity bill (test)', false, '18:00']].forEach(([title, top, time], i) => {
    const id = `t-task-${today}-${i}`;
    tasks[id] = { id, date: today, title, top, done: false, time, createdAt: now - (3 - i) * 3600e3 };
  });
  save('tasks', tasks);

  const reminders = load('reminders');
  const tz = -new Date(now).getTimezoneOffset();
  [
    ['Buy flowers (test)', null, false],
    ['Call mum (test)', at(today, '21:00'), false],
    ['Pick up the parcel (test)', at(key(now + DAY), '09:00'), true],
  ].forEach(([text, remindAt, pinned], i) => {
    const id = `t-reminder-${i}`;
    reminders[id] = { id, text, remindAt, doneAt: null, pinned, createdAt: now - (3 - i) * 3600e3, tz };
  });
  save('reminders', reminders);

  location.href = '/';
  return 'Test data added';
})();
