const jwt = require('jsonwebtoken');

function signedIn(req, res) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) { res.status(401).json({ error: 'Missing token' }); return false; }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return true;
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
    return false;
  }
}

// The main admin: everything in the admin portal. A hospital login (its token
// names a hospital) is refused here, so every content, media and settings
// route stays closed to it.
function requireAuth(req, res, next) {
  if (!signedIn(req, res)) return;
  if (req.user.hospital) return res.status(403).json({ error: 'This login can only open its hospital’s bookings and enquiries.' });
  next();
}

// Any signed-in account, hospital logins included: bookings and enquiries
// (scoped to the hospital there), the account itself and its password.
function requireStaff(req, res, next) {
  if (!signedIn(req, res)) return;
  next();
}

module.exports = { requireAuth, requireStaff };
