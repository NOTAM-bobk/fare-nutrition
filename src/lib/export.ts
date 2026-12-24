import type { FoodEntry, NutritionGoals, Profile, WaterEntry } from '@/types';
import { formatDateShort, formatTime, formatWater } from './utils';
import { sumEntries } from './nutrition';

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ExportBundle {
  profile: Profile | null;
  goals: NutritionGoals | null;
  entries: FoodEntry[];
  water: WaterEntry[];
}

export function exportJSON(bundle: ExportBundle) {
  const payload = {
    app: 'Fare Nutrition',
    exported_at: new Date().toISOString(),
    profile: bundle.profile
      ? {
          name: bundle.profile.name,
          email: bundle.profile.email,
          age: bundle.profile.age,
          height_cm: bundle.profile.height_cm,
          weight_kg: bundle.profile.weight_kg,
          activity_level: bundle.profile.activity_level,
          primary_goal: bundle.profile.primary_goal,
          dietary_preferences: bundle.profile.dietary_preferences,
          allergies: bundle.profile.allergies,
          units: bundle.profile.units,
          timezone: bundle.profile.timezone,
        }
      : null,
    goals: bundle.goals,
    food_entries: bundle.entries,
    water_entries: bundle.water,
  };
  download(`fare-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCSV(entries: FoodEntry[]): string {
  const header = [
    'Date',
    'Time',
    'Meal',
    'Food',
    'Servings',
    'Serving unit',
    'Calories (kcal)',
    'Protein (g)',
    'Carbs (g)',
    'Fat (g)',
    'Fiber (g)',
    'Sugar (g)',
    'Sodium (mg)',
    'Source',
    'AI estimate',
  ];
  const rows = [...entries]
    .sort((a, b) => (a.consumed_at < b.consumed_at ? 1 : -1))
    .map((e) => {
      const d = new Date(e.consumed_at);
      return [
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        formatTime(e.consumed_at),
        e.meal_type,
        e.food_name,
        e.quantity,
        e.serving_unit,
        Math.round(e.calories),
        Math.round(e.protein * 10) / 10,
        Math.round(e.carbohydrates * 10) / 10,
        Math.round(e.fat * 10) / 10,
        Math.round(e.fiber * 10) / 10,
        Math.round(e.sugar * 10) / 10,
        Math.round(e.sodium),
        e.source,
        e.ai_estimated ? 'yes' : 'no',
      ];
    });
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function exportCSV(entries: FoodEntry[]) {
  download(`fare-food-diary-${new Date().toISOString().slice(0, 10)}.csv`, buildCSV(entries), 'text/csv;charset=utf-8');
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportReportPDF(bundle: ExportBundle) {
  const win = window.open('', '_blank', 'width=920,height=760');
  if (!win) {
    throw new Error('Your browser blocked the report window. Allow pop-ups for Fare and try again.');
  }
  const days = new Map<string, FoodEntry[]>();
  for (const e of bundle.entries) {
    const d = new Date(e.consumed_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const list = days.get(key) ?? [];
    list.push(e);
    days.set(key, list);
  }
  const sortedDays = Array.from(days.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const daySections = sortedDays
    .map(([key, list]) => {
      const totals = sumEntries(list);
      const rows = list
        .sort((a, b) => (a.consumed_at > b.consumed_at ? 1 : -1))
        .map(
          (e) => `<tr>
            <td>${esc(formatTime(e.consumed_at))}</td>
            <td>${esc(e.meal_type)}</td>
            <td><strong>${esc(e.food_name)}</strong>${e.ai_estimated ? ' <span class="tag">estimate</span>' : ''}</td>
            <td class="num">${Math.round(e.calories)}</td>
            <td class="num">${Math.round(e.protein)} g</td>
            <td class="num">${Math.round(e.carbohydrates)} g</td>
            <td class="num">${Math.round(e.fat)} g</td>
          </tr>`,
        )
        .join('');
      return `<section class="day">
        <div class="day-head">
          <h2>${esc(formatDateShort(key))}</h2>
          <p>${Math.round(totals.calories)} kcal · ${Math.round(totals.protein)} g protein · ${Math.round(totals.carbohydrates)} g carbs · ${Math.round(totals.fat)} g fat</p>
        </div>
        <table>
          <thead><tr><th>Time</th><th>Meal</th><th>Food</th><th class="num">Energy</th><th class="num">Protein</th><th class="num">Carbs</th><th class="num">Fat</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </section>`;
    })
    .join('');

  const allTotals = sumEntries(bundle.entries);
  const goal = bundle.goals?.calorie_target;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Fare nutrition report</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #173f2a; margin: 0; padding: 40px; background: #fff; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #173f2a; padding-bottom: 20px; margin-bottom: 24px; }
  .brand { font-size: 28px; font-weight: 800; letter-spacing: -0.04em; margin: 0; }
  .brand span { color: #3e7e5b; }
  .meta { text-align: right; color: #5e6f63; font-size: 12px; line-height: 1.6; }
  h1 { font-size: 26px; margin: 0 0 8px; letter-spacing: -0.03em; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 22px 0 30px; }
  .stat { background: #f1f5ee; border-radius: 12px; padding: 14px 16px; }
  .stat b { display: block; font-size: 22px; letter-spacing: -0.02em; }
  .stat small { color: #5e6f63; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
  .day { margin-bottom: 26px; page-break-inside: avoid; }
  .day-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
  .day-head h2 { font-size: 16px; margin: 0; }
  .day-head p { margin: 0; color: #5e6f63; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; color: #5e6f63; font-weight: 600; padding: 7px 8px; border-bottom: 1px solid #dfe6dc; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
  td { padding: 8px; border-bottom: 1px solid #edf1ea; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .tag { display: inline-block; margin-left: 4px; font-size: 9px; background: #e6f0e7; color: #3e7e5b; padding: 1px 5px; border-radius: 99px; text-transform: uppercase; letter-spacing: 0.04em; }
  .foot { margin-top: 30px; color: #5e6f63; font-size: 11px; line-height: 1.6; border-top: 1px solid #dfe6dc; padding-top: 14px; }
  .empty { color: #5e6f63; padding: 30px 0; }
  @media print { body { padding: 20px; } }
</style></head>
<body>
  <div class="top">
    <div>
      <p class="brand">fare<span>.</span></p>
      <p style="margin:6px 0 0;color:#5e6f63;font-size:12px;">Nutrition made clear</p>
    </div>
    <div class="meta">
      ${esc(bundle.profile?.name ?? 'Fare member')}<br>
      Generated ${esc(new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))}<br>
      ${sortedDays.length} logged day${sortedDays.length === 1 ? '' : 's'} · ${bundle.entries.length} meal${bundle.entries.length === 1 ? '' : 's'}
    </div>
  </div>
  <h1>Your nutrition report</h1>
  <p style="color:#5e6f63;font-size:13px;margin:0;">A summary of logged meals and hydration. Values marked as estimates may vary.</p>
  <div class="summary">
    <div class="stat"><small>Logged energy</small><b>${Math.round(allTotals.calories)} kcal</b></div>
    <div class="stat"><small>Protein</small><b>${Math.round(allTotals.protein)} g</b></div>
    <div class="stat"><small>Carbohydrates</small><b>${Math.round(allTotals.carbohydrates)} g</b></div>
    <div class="stat"><small>Fat</small><b>${Math.round(allTotals.fat)} g</b></div>
  </div>
  ${bundle.goals ? `<p style="font-size:12px;color:#5e6f63;margin:-14px 0 24px;">Daily targets: ${goal ? `${Math.round(goal)} kcal · ` : ''}${Math.round(bundle.goals.protein_target)} g protein · ${Math.round(bundle.goals.carbs_target)} g carbs · ${Math.round(bundle.goals.fat_target)} g fat · ${Math.round(bundle.goals.fiber_target)} g fiber · ${esc(formatWater(bundle.goals.water_target_ml, bundle.profile?.units ?? 'imperial'))} water</p>` : ''}
  ${daySections || '<p class="empty">No meals logged yet. Your report will appear here after you log food.</p>'}
  <p class="foot">Fare provides educational nutrition estimates and is not a medical device or a substitute for advice from a qualified health professional. Days without logs are not shown and are not treated as zero intake. ${esc(bundle.water.length ? `Water entries in this export: ${bundle.water.length}.` : '')}</p>
</body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    try {
      win.print();
    } catch {
      // The user can still use the browser's print command in the opened report tab.
    }
  }, 400);
}
