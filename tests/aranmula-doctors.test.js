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

function database(doctors = []) {
  const rows = { doctor: doctors.map((d, i) => ({ id: i + 1, sortOrder: i + 1, ...d })), setting: [] };
  const table = (name) => ({
    findMany: async () => rows[name],
    findUnique: async ({ where }) => rows[name].find((r) => r.key === where.key) || null,
    create: async ({ data }) => { const row = { id: rows[name].length + 1, ...data }; rows[name].push(row); return row; },
    update: async ({ where, data }) => Object.assign(rows[name].find((r) => r.id === where.id), data),
  });
  return { rows, doctor: table('doctor'), setting: table('setting') };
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
