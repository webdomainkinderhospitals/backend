// Hospital logins: an admin account tied to one hospital sees and works only
// that hospital's appointment requests and enquiries, and nothing else in the
// admin. Accounts with no hospital are the main admin, as before.
//
// An enquiry names its hospital as the website sent it ("Kinder Kochi",
// "Kinder Hospitals Kochi", "Kinder Alappuzha" …), so a hospital's enquiries
// are those whose hospital mentions one of its places. The Alappuzha clinic
// belongs to Kinder Cherthala.
const HOSPITALS = {
  Kochi: ['Kochi', 'Cochin'],
  Cherthala: ['Cherthala', 'Alappuzha'],
  Aranmula: ['Aranmula'],
  Kollam: ['Kollam'],
};

// "kochi" → "Kochi"; anything else → ''
function hospitalName(value) {
  const v = String(value || '').trim().toLowerCase();
  return Object.keys(HOSPITALS).find((h) => h.toLowerCase() === v) || '';
}

// Prisma filter for a hospital's enquiries; null for the main admin (all).
function enquiryScope(hospital) {
  const name = hospitalName(hospital);
  if (!name) return null;
  return { OR: HOSPITALS[name].map((place) => ({ hospital: { contains: place, mode: 'insensitive' } })) };
}

// The same test on one enquiry already loaded.
function inScope(hospital, enquiry) {
  const name = hospitalName(hospital);
  if (!name) return true;
  const text = String(enquiry?.hospital || '').toLowerCase();
  return HOSPITALS[name].some((place) => text.includes(place.toLowerCase()));
}

module.exports = { HOSPITALS, hospitalName, enquiryScope, inScope };
