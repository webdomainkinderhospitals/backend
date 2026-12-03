// One-time bootstraps for Kinder Women & Children's Hospital – Aranmula
// (kinderaranmula.com, a unit of St. Thomas Hospital Malakara).
//
// v1 creates the location + specialities; v2 refreshes the content to match
// the hospital's own website (welcome text, SICU/NICU facility details,
// Radiology & Diagnostics, professional images). Each step is guarded by a
// Setting flag and NEVER overwrites a field the admin has already changed.
const prisma = require('./prisma');

const FLAG_V1 = 'bootstrap.aranmula';
const FLAG_V2 = 'bootstrap.aranmula.v2';

// v1 texts — kept verbatim so v2 can tell "untouched" apart from admin edits.
const V1_DESCRIPTION =
  "Kinder Women & Children's Hospital, Aranmula brings the Kinder Group's " +
  'kindness-first care to Pathanamthitta as a trusted unit of St. Thomas ' +
  'Hospital, Malakara. The centre offers complete maternity care including ' +
  'normal and high-risk deliveries with antenatal education, personalised ' +
  "women's healthcare — menstrual issues, PCOD/PCOS, fibroids, " +
  'endometriosis, infertility evaluation and menopausal care — and ' +
  'dedicated care for infants, children and adolescents with vaccinations ' +
  'and growth monitoring. Newborns, including premature and high-risk ' +
  'babies, are looked after with advanced neonatal facilities and expert ' +
  'monitoring, supported by two fully equipped labour rooms, two ' +
  'state-of-the-art operation theatres and in-house ultrasound, X-ray and ' +
  'lab diagnostics.';

const V1_HIGHLIGHTS =
  'A unit of St. Thomas Hospital, Malakara\n' +
  'Complete maternity care — normal & high-risk deliveries\n' +
  'Advanced neonatal care for premature & high-risk newborns\n' +
  'Two fully equipped labour rooms · two modern operation theatres\n' +
  "Personalised women's healthcare — PCOD/PCOS, fibroids, infertility evaluation, menopause\n" +
  'Paediatric & adolescent care with vaccinations and growth monitoring\n' +
  'In-house ultrasound, X-ray and lab diagnostics';

// v2 — matches kinderaranmula.com's own welcome text and facilities.
const V2_DESCRIPTION =
  "Kinder Women & Children's Hospital, Aranmula is dedicated to providing " +
  'compassionate, advanced and holistic healthcare for women and children. ' +
  'As a trusted unit of St. Thomas Hospital, Malakara, it continues a ' +
  'legacy of excellence and patient-centred care. An expert team of ' +
  'obstetricians, gynaecologists, paediatricians and neonatologists ' +
  'delivers comprehensive care — from pregnancy and childbirth to ' +
  'paediatric and adolescent health — in a safe and supportive ' +
  'environment. Facilities include two fully equipped labour rooms with ' +
  'advanced fetal monitoring, two state-of-the-art operation theatres for ' +
  'obstetric, gynaecological and paediatric surgery, a three-bedded ' +
  'Surgical ICU, a five-bedded Level 3 NICU for premature and high-risk ' +
  'newborns, and in-house ultrasound, X-ray and lab diagnostics. With ' +
  'modern infrastructure, advanced technology and a warm, family-friendly ' +
  'atmosphere, Kinder Aranmula ensures comfort, safety and quality care ' +
  'at every stage of life.';

const V2_HIGHLIGHTS =
  'A unit of St. Thomas Hospital, Malakara\n' +
  'Expert obstetricians, gynaecologists, paediatricians & neonatologists\n' +
  'Two fully equipped labour rooms with advanced fetal monitoring\n' +
  'Two state-of-the-art operation theatres — obstetric, gynaec & paediatric surgery\n' +
  'Three-bedded Surgical ICU (SICU) with continuous monitoring\n' +
  'Five-bedded Level 3 NICU for premature & high-risk newborns\n' +
  "Personalised women's healthcare — PCOD/PCOS, fibroids, infertility evaluation, menopause\n" +
  'In-house ultrasound, X-ray and lab diagnostics';

// Professional stock photography already proven good in this project.
const CARD_IMAGE =
  'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=800&q=80';
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1551601651-2a8555f1a136?auto=format&fit=crop&w=1920&q=80';

const LOCATION = {
  name: 'Aranmula',
  slug: 'aranmula',
  city: 'Aranmula',
  country: 'India',
  tagline: "Women & children's hospital — a unit of St. Thomas Hospital, Malakara.",
  description: V2_DESCRIPTION,
  highlights: V2_HIGHLIGHTS,
  address:
    'St. Thomas Hospital campus, Malakkara – Kurichimuttom Road (SH 10), Aranmula, Kerala 689532',
  phone: '+91 468 231 7494',
  email: 'contactus@kinderhospital.in',
  website: 'https://kinderaranmula.com',
  websiteLabel: 'Visit kinderaranmula.com →',
  since: "Women & Children's",
  imageUrl: CARD_IMAGE,
  heroImageUrl: HERO_IMAGE,
  international: false,
  published: true,
};

// (Maternity, High Risk Pregnancy and Women's Wellness were taken off the
// list on 3 Dec 2026; see v7.)
const SPECIALITIES = [
  'Obstetrics',
  'Gynaecology',
  'Paediatrics',
  'Neonatology',
  'Radiology & Diagnostics',
];

const FLAG_V3 = 'bootstrap.aranmula.v3';

// The Aranmula medical team as published on kinderaranmula.com.
// Photos are not seeded — upload each doctor's real portrait via the admin
// (Services & Doctors → edit doctor → upload photo); a branded placeholder
// shows until then.
const DOCTORS = [
  { name: 'Dr. Aswathi A. S', designation: 'MBBS, MS (Obstetrics & Gynaecology)', speciality: 'Obstetrics & Gynaecology' },
  { name: 'Dr. Milena Kamal', designation: 'MBBS, MS (Obstetrics & Gynaecology) — Neonatology and Paediatrics', speciality: 'Obstetrics & Gynaecology' },
  { name: 'Dr. Sethulakshmi S', designation: 'MBBS, DNB, MNAMS · Diploma in Cosmetic Gynaecology · Fellowship in Laparoscopy & NDVH', speciality: 'Gynaecology' },
  { name: 'Dr. Jeswin Mary James', designation: 'MBBS, DCH, DNB (Paediatrics)', speciality: 'Paediatrics' },
  { name: 'Dr. Ganga M P', designation: 'MBBS, DGO', speciality: 'Obstetrics & Gynaecology' },
];

const norm = (s) => String(s || '').trim().toLowerCase();

const FLAG_V4 = 'bootstrap.aranmula.v4';

// v4 — doctors the hospital asked to list at Aranmula (27 Nov 2026). A doctor
// already in the database (at another hospital) gets Aranmula added to their
// hospitals; one not yet in it is created at Aranmula. Dr Charlie Cherian
// came without a speciality, so he is only added when already in the
// database. The website does the same (Frontend lib/aranmula-doctors.mjs).
const JOINING = [
  { name: 'Dr. Chris Placid', speciality: 'Paediatrics', bio: 'MBBS, MD (Pediatrics), Fellowship in Neonatology' },
  { name: 'Dr. Simi Thomas', speciality: 'Obstetrics & Gynaecology', bio: 'Fellowship in Minimal Access Surgery, Fellowship in Reproductive Medicine, Professional Diploma in Fetal Medicine' },
  { name: 'Dr. Charlie Cherian', onlyIfListed: true },
];

// v5 — the medical team published on kinderaranmula.com, again (1 Dec 2026):
// the live list had lost them. Same rules as v4.
const FLAG_V5 = 'bootstrap.aranmula.v5';
const ROSTER = DOCTORS.map(({ name, designation, speciality }) => ({
  name, speciality,
  bio: name === 'Dr. Sethulakshmi S'
    ? 'MBBS, DNB, MNAMS, FCGSM · Fellowship in Laparoscopy & Cosmetic Gynaecology'
    : designation.replace(/\s*—.*$/, ''),
}));

// v6 — Dr Charlie Cherian's speciality and degrees came on 1 Dec 2026, so he
// is now created at Aranmula if v4 found him nowhere. Same rules as v4.
const FLAG_V6 = 'bootstrap.aranmula.v6';
const CHARLIE = [{ name: 'Dr. Charlie Cherian', speciality: 'Anaesthesiology', bio: 'MBBS, MD' }];

// "Dr Simi Thomas" / "Dr. Simi Thomas K": the same first name, with every
// word of the shorter name in the longer one.
const nameWords = (name) => String(name || '').toLowerCase().replace(/\bdr\b\.?/g, ' ').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
function sameDoctor(a, b) {
  const x = nameWords(a), y = nameWords(b);
  if (!x.length || !y.length || x[0] !== y[0]) return false;
  if (x.join('') === y.join('')) return true;
  if (x.length < 2 || y.length < 2) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return x.at(-1) === y.at(-1) || short.every((w) => long.includes(w));
}
const placesOf = (doc) => String(doc.location || '').split(',').map((s) => s.trim()).filter(Boolean);

async function joinAranmulaDoctors(db = prisma, list = JOINING, flag = FLAG_V4) {
  if (await db.setting.findUnique({ where: { key: flag } })) return;
  const existing = await db.doctor.findMany();
  let sort = existing.reduce((m, d) => Math.max(m, d.sortOrder || 0), 0);
  for (const join of list) {
    const listed = existing.filter((d) => sameDoctor(join.name, d.name));
    // a second doctor of the same name makes it a guess
    if (new Set(listed.map((d) => norm(d.name))).size > 1) continue;
    if (listed.some((d) => !placesOf(d).length || placesOf(d).some((p) => norm(p) === 'aranmula'))) continue;
    if (listed.length) {
      await db.doctor.update({ where: { id: listed[0].id }, data: { location: [...placesOf(listed[0]), 'Aranmula'].join(', ') } });
    } else if (!join.onlyIfListed) {
      await db.doctor.create({
        data: { name: join.name, speciality: join.speciality, bio: join.bio, location: 'Aranmula', sortOrder: ++sort, published: true },
      });
    }
  }
  await db.setting.create({ data: { key: flag, value: 'done' } });
}

// v7 — the hospital took these off Kinder Aranmula's list (3 Dec 2026).
// Nothing is deleted: Aranmula-only doctors and Aranmula's own department
// entries are unpublished (the admin can publish them again); a doctor who
// also works at another hospital just loses Aranmula from their hospitals.
const FLAG_V7 = 'bootstrap.aranmula.v7';
const LEAVING_DOCTORS = ['Dr. Aswathi A. S', 'Dr. Milena Kamal', 'Dr. Ganga M P'];
const LEAVING_DEPARTMENTS = ['Maternity', 'High Risk Pregnancy', "Women's Wellness"];
const letters = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

async function leaveAranmula(db = prisma) {
  if (await db.setting.findUnique({ where: { key: FLAG_V7 } })) return;
  for (const doc of await db.doctor.findMany()) {
    if (!LEAVING_DOCTORS.some((name) => sameDoctor(name, doc.name))) continue;
    const places = placesOf(doc);
    if (!places.some((p) => norm(p) === 'aranmula')) continue;
    const rest = places.filter((p) => norm(p) !== 'aranmula');
    await db.doctor.update({ where: { id: doc.id }, data: rest.length ? { location: rest.join(', ') } : { published: false } });
  }
  const gone = new Set(LEAVING_DEPARTMENTS.map(letters));
  for (const spec of await db.speciality.findMany()) {
    if (norm(spec.location) === 'aranmula' && gone.has(letters(spec.name)) && spec.published !== false) {
      await db.speciality.update({ where: { id: spec.id }, data: { published: false } });
    }
  }
  await db.setting.create({ data: { key: FLAG_V7, value: 'done' } });
}

async function ensureSpecialities() {
  const existing = await prisma.speciality.findMany({ where: { location: 'Aranmula' } });
  const have = new Set(existing.map((s) => norm(s.name)));
  let sort = existing.reduce((m, s) => Math.max(m, s.sortOrder || 0), 0);
  for (const name of SPECIALITIES) {
    if (have.has(norm(name))) continue;
    await prisma.speciality.create({
      data: { name, location: 'Aranmula', sortOrder: ++sort, published: true },
    });
  }
}

async function bootstrapAranmula() {
  const findLoc = () =>
    prisma.location.findFirst({ where: { name: { equals: 'Aranmula', mode: 'insensitive' } } });

  // v1 — create everything on installs that never had Aranmula.
  if (!(await prisma.setting.findUnique({ where: { key: FLAG_V1 } }))) {
    if (!(await findLoc())) {
      const maxSort = await prisma.location.aggregate({ _max: { sortOrder: true } });
      await prisma.location.create({
        data: { ...LOCATION, sortOrder: (maxSort._max.sortOrder || 0) + 1 },
      });
      console.log('Bootstrapped Kinder Aranmula location');
    }
    await ensureSpecialities();
    await prisma.setting.create({ data: { key: FLAG_V1, value: 'done' } });
  }

  // v2 — refresh installs that got v1: better copy, SICU/NICU facilities,
  // images and the Radiology & Diagnostics speciality. Only fields still
  // carrying the v1 text (or empty) are touched; admin edits always win.
  if (!(await prisma.setting.findUnique({ where: { key: FLAG_V2 } }))) {
    const loc = await findLoc();
    if (loc) {
      const data = {};
      if (!loc.description || loc.description === V1_DESCRIPTION) data.description = V2_DESCRIPTION;
      if (!loc.highlights || loc.highlights === V1_HIGHLIGHTS) data.highlights = V2_HIGHLIGHTS;
      if (!loc.imageUrl) data.imageUrl = CARD_IMAGE;
      if (!loc.heroImageUrl) data.heroImageUrl = HERO_IMAGE;
      if (Object.keys(data).length) {
        await prisma.location.update({ where: { id: loc.id }, data });
      }
      await ensureSpecialities();
      console.log('Refreshed Kinder Aranmula content (v2)');
    }
    await prisma.setting.create({ data: { key: FLAG_V2, value: 'done' } });
  }

  // v3 — the published Aranmula doctor roster. Created once; never touches
  // doctors that already exist (by name) or later admin edits/deletions.
  if (!(await prisma.setting.findUnique({ where: { key: FLAG_V3 } }))) {
    const existing = await prisma.doctor.findMany();
    const have = new Set(existing.map((d) => norm(d.name)));
    let sort = existing.reduce((m, d) => Math.max(m, d.sortOrder || 0), 0);
    let created = 0;
    for (const doc of DOCTORS) {
      if (have.has(norm(doc.name))) continue;
      await prisma.doctor.create({
        data: { ...doc, location: 'Aranmula', sortOrder: ++sort, published: true },
      });
      created++;
    }
    if (created) console.log(`Bootstrapped ${created} Aranmula doctors`);
    await prisma.setting.create({ data: { key: FLAG_V3, value: 'done' } });
  }

  await joinAranmulaDoctors();
  await joinAranmulaDoctors(prisma, ROSTER, FLAG_V5);
  await joinAranmulaDoctors(prisma, CHARLIE, FLAG_V6);
  await leaveAranmula();
}

module.exports = { bootstrapAranmula, joinAranmulaDoctors, JOINING, FLAG_V4, ROSTER, FLAG_V5, CHARLIE, FLAG_V6, leaveAranmula, FLAG_V7 };
