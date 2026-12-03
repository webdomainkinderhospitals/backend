const { test } = require('node:test');
const assert = require('node:assert/strict');

// Driven against an in-memory stand-in for the database, as in the other
// bootstrap tests.
const Module = require('module');
const load = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './prisma') return {};
  return load.apply(this, arguments);
};
const { joinAranmulaDoctors, FLAG_V4 } = require('../src/lib/bootstrapAranmula');
Module._load = load;

function database(doctors = [], specialities = []) {
  const rows = {
    doctor: doctors.map((d, i) => ({ id: i + 1, sortOrder: i + 1, ...d })), setting: [],
    speciality: specialities.map((s, i) => ({ id: i + 1, published: true, ...s })),
  };
  const table = (name) => ({
    findMany: async () => rows[name],
    findUnique: async ({ where }) => rows[name].find((r) => r.key === where.key) || null,
    create: async ({ data }) => { const row = { id: rows[name].length + 1, ...data }; rows[name].push(row); return row; },
    update: async ({ where, data }) => Object.assign(rows[name].find((r) => r.id === where.id), data),
  });
  return { rows, doctor: table('doctor'), setting: table('setting'), speciality: table('speciality') };
}

test('doctors not yet in the database are created at Aranmula', async () => {
  const db = database([{ name: 'Dr. Ganga M P', location: 'Aranmula' }]);
  await joinAranmulaDoctors(db);
  const added = db.rows.doctor.slice(1);
  assert.deepEqual(added.map((d) => [d.name, d.location, d.speciality]), [
    ['Dr. Chris Placid', 'Aranmula', 'Paediatrics'],
    ['Dr. Simi Thomas', 'Aranmula', 'Obstetrics & Gynaecology'],
  ]);
  assert.equal(added[0].bio, 'MBBS, MD (Pediatrics), Fellowship in Neonatology');
  assert.ok(db.rows.setting.some((s) => s.key === FLAG_V4));
});

test('doctors already in the database get Aranmula added, once', async () => {
  const db = database([
    { name: 'Dr Chris Placid', location: 'Kochi' }, { name: 'Dr. Charlie Cherian', location: 'Cherthala, Alappuzha' },
    { name: 'Dr. Simi Thomas K', location: 'Aranmula' },
  ]);
  await joinAranmulaDoctors(db);
  await joinAranmulaDoctors(db);
  assert.deepEqual(db.rows.doctor.map((d) => d.location), ['Kochi, Aranmula', 'Cherthala, Alappuzha, Aranmula', 'Aranmula']);
});

test('the step runs once, so later admin changes stay', async () => {
  const db = database();
  await joinAranmulaDoctors(db);
  db.rows.doctor.splice(0); // deleted in the admin
  await joinAranmulaDoctors(db);
  assert.equal(db.rows.doctor.length, 0);
});

test('v5 brings back the kinderaranmula.com team, never twice', async () => {
  const { ROSTER, FLAG_V5 } = require('../src/lib/bootstrapAranmula');
  const db = database([{ name: 'Dr. Ganga M P', location: 'Aranmula' }, { name: 'Dr. Jeswin Mary James', location: 'Kochi' }]);
  await joinAranmulaDoctors(db, ROSTER, FLAG_V5);
  await joinAranmulaDoctors(db, ROSTER, FLAG_V5);
  assert.deepEqual(db.rows.doctor.map((d) => [d.name, d.location]), [
    ['Dr. Ganga M P', 'Aranmula'], ['Dr. Jeswin Mary James', 'Kochi, Aranmula'],
    ['Dr. Aswathi A. S', 'Aranmula'], ['Dr. Milena Kamal', 'Aranmula'], ['Dr. Sethulakshmi S', 'Aranmula'],
  ]);
  assert.equal(db.rows.doctor[3].bio, 'MBBS, MS (Obstetrics & Gynaecology)');
  assert.match(db.rows.doctor[4].bio, /^MBBS, DNB, MNAMS, FCGSM/);
  assert.ok(db.rows.setting.some((s) => s.key === FLAG_V5));
});

test('v6 lists Dr Charlie Cherian at Aranmula, now that his speciality is known', async () => {
  const { CHARLIE, FLAG_V6 } = require('../src/lib/bootstrapAranmula');
  const fresh = database();
  await joinAranmulaDoctors(fresh, CHARLIE, FLAG_V6);
  await joinAranmulaDoctors(fresh, CHARLIE, FLAG_V6);
  assert.deepEqual(fresh.rows.doctor.map((d) => [d.name, d.speciality, d.bio, d.location]), [
    ['Dr. Charlie Cherian', 'Anaesthesiology', 'MBBS, MD', 'Aranmula'],
  ]);
  // already at Aranmula (v4 found him): nothing changes
  const done = database([{ name: 'Dr Charlie Cherian', location: 'Kollam, Aranmula' }]);
  await joinAranmulaDoctors(done, CHARLIE, FLAG_V6);
  assert.deepEqual(done.rows.doctor.map((d) => d.location), ['Kollam, Aranmula']);
});

test('v7 takes three doctors and three departments off Kinder Aranmula, once, deleting nothing', async () => {
  const { leaveAranmula, FLAG_V7 } = require('../src/lib/bootstrapAranmula');
  const db = database([
    { name: 'Dr. Aswathi A. S', location: 'Aranmula', published: true }, { name: 'Dr. Milena Kamal', location: 'Aranmula', published: true },
    { name: 'Dr Ganga M P', location: 'Kollam, Aranmula', published: true }, { name: 'Dr. Jeswin Mary James', location: 'Aranmula', published: true },
  ], [
    { name: 'Maternity', location: 'Aranmula' }, { name: 'High Risk Pregnancy', location: 'Aranmula' },
    { name: "Women's Wellness", location: 'Aranmula' }, { name: 'Obstetrics', location: 'Aranmula' }, { name: 'Maternity', location: 'Kochi' },
  ]);
  await leaveAranmula(db);
  assert.deepEqual(db.rows.doctor.map((d) => [d.name, d.location, d.published]), [
    ['Dr. Aswathi A. S', 'Aranmula', false], ['Dr. Milena Kamal', 'Aranmula', false],
    ['Dr Ganga M P', 'Kollam', true], ['Dr. Jeswin Mary James', 'Aranmula', true],
  ]);
  assert.deepEqual(db.rows.speciality.map((s) => s.published), [false, false, false, true, true]);
  db.rows.doctor[0].published = true; // published again in the admin
  await leaveAranmula(db);
  assert.equal(db.rows.doctor[0].published, true);
  assert.equal(db.rows.doctor.length, 4);
  assert.ok(db.rows.setting.some((s) => s.key === FLAG_V7));
});
