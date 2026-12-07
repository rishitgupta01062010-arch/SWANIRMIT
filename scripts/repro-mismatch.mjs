/**
 * SWANIRMIT — exact reproduction of the owner/teacher result mismatch.
 *
 * Scenario reported: cough + sneezing + sore throat, moderate, today,
 * milk allergy, no warning signs, no headache red flags.
 *
 * Run: node scripts/repro-mismatch.mjs
 */
import { evaluateWellness, RECIPES } from '../src/lib/wellness-engine.ts';
import { INGREDIENTS } from '../src/lib/ingredient-library.ts';

const DEFAULT_INVENTORY = INGREDIENTS.map((item) => item.id);

const base = {
  warningSigns: [],
  headacheWarningSigns: [],
  symptoms: ['Cough', 'Sneezing', 'Sore throat'],
  duration: 'Today',
  severity: 'Moderate',
  ageRange: '18–64 years',
  allergies: 'milk',
  conditions: '',
  pregnancy: 'Not applicable / prefer not to say',
  medications: '',
};

function run(name, q, inventory = DEFAULT_INVENTORY) {
  let r;
  try {
    r = evaluateWellness(q, inventory);
  } catch (e) {
    console.log(`${name.padEnd(46)} THREW: ${e.message}`);
    return;
  }
  console.log(
    `${name.padEnd(46)} level=${r.level} urgent=${String(r.urgent).padEnd(5)} ` +
      `withheld=${String(r.withholdPreparations).padEnd(5)} suggestions=[${r.suggestions.map((s) => s.title).join(' | ')}]`,
  );
  if (r.urgentReason || r.withholdReason) console.log(`${''.padEnd(46)} reason: ${r.urgentReason || r.withholdReason}`);
}

console.log('=== EXACT REPORTED SCENARIO ===');
run('cough+sneeze+sore, moderate, today, milk', base);
console.log('inventory count:', DEFAULT_INVENTORY.length, '| recipes:', RECIPES.length);

console.log('\n=== SERIALIZATION / DEVICE VARIANTS ===');
run('allergy "Milk " (caps + trailing space)', { ...base, allergies: 'Milk ' });
run('allergy "milk,dust"', { ...base, allergies: 'milk,dust' });
run('severity lowercase "moderate"', { ...base, severity: 'moderate' });
run('empty kitchen inventory', base, []);
run('partial kitchen (ginger+lemon+tulsi+honey)', base, ['ginger', 'lemon', 'tulsi', 'honey']);
run(
  'old stored draft: no headacheWarningSigns key',
  (() => {
    const q = { ...base };
    delete q.headacheWarningSigns;
    return q;
  })(),
);
run(
  'old stored draft: no warningSigns key',
  (() => {
    const q = { ...base };
    delete q.warningSigns;
    return q;
  })(),
);

console.log('\n=== DRIFT TRIGGERS: does each flip the care level? ===');
run('+ one warning sign accidentally selected', { ...base, warningSigns: ['Rapidly worsening symptoms'] });
run('+ stale Seizure warning sign in draft', { ...base, warningSigns: ['Seizure'] });
run('+ severity Severe', { ...base, severity: 'Severe' });
run('+ duration More than a week', { ...base, duration: 'More than a week' });
run('+ age Under 3 months & Fever', { ...base, symptoms: ['Fever'], ageRange: 'Under 3 months' });
run('+ headache red flag', { ...base, headacheWarningSigns: ['Severe or worsening headache'] });

console.log('\n=== SAME ANSWERS, REPEAT DETERMINISM (10 runs) ===');
const keys = new Set();
for (let i = 0; i < 10; i += 1) {
  const r = evaluateWellness(base, DEFAULT_INVENTORY);
  keys.add(`${r.level}|${r.suggestions.map((s) => s.id).join(',')}`);
}
console.log('distinct outcomes:', keys.size, [...keys]);
