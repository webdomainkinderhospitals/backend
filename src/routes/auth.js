const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { requireAuth, requireStaff } = require('../middleware/auth');
const { HOSPITALS, hospitalName } = require('../lib/hospitalScope');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, hospital: u.hospital || '' });

function authRouter(db = require('../lib/prisma')) {
  const router = express.Router();

  router.post('/login', async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
      const user = await db.adminUser.findUnique({ where: { email: String(email).trim().toLowerCase() } });
      if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const claims = { sub: user.id, email: user.email, name: user.name, role: user.role };
      if (user.hospital) claims.hospital = user.hospital;
      const token = jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: '12h' });
      res.json({ token, user: publicUser(user) });
    } catch (e) {
      next(e);
    }
  });

  router.get('/me', requireStaff, (req, res) => {
    res.json({ user: { ...req.user, hospital: req.user.hospital || '' } });
  });

  router.post('/change-password', requireStaff, async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (!currentPassword || !newPassword || String(newPassword).length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters' });
      }
      const user = await db.adminUser.findUnique({ where: { id: req.user.sub } });
      if (!user || !(await bcrypt.compare(String(currentPassword), user.passwordHash))) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
      await db.adminUser.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(String(newPassword), 10) },
      });
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  // Hospital logins, managed by the main admin: one or more accounts per
  // hospital, each seeing only that hospital's bookings and enquiries. Main
  // admin accounts are never listed, changed or removed here.
  router.get('/hospital-logins', requireAuth, async (req, res, next) => {
    try {
      const users = await db.adminUser.findMany({ where: { NOT: { hospital: '' } }, orderBy: { id: 'asc' } });
      res.json({ hospitals: Object.keys(HOSPITALS), users: users.map(publicUser) });
    } catch (e) { next(e); }
  });

  router.post('/hospital-logins', requireAuth, async (req, res, next) => {
    try {
      const hospital = hospitalName(req.body?.hospital);
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!hospital) return res.status(400).json({ error: 'Choose a hospital' });
      if (!EMAIL.test(email)) return res.status(400).json({ error: 'Enter a valid email (login ID)' });
      if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
      if (await db.adminUser.findUnique({ where: { email } })) return res.status(409).json({ error: 'That login ID is already in use' });
      const user = await db.adminUser.create({
        data: {
          email, hospital, role: 'hospital',
          name: String(req.body?.name || '').trim().slice(0, 80) || `Kinder ${hospital}`,
          passwordHash: await bcrypt.hash(password, 10),
        },
      });
      res.status(201).json(publicUser(user));
    } catch (e) { next(e); }
  });

  // Set a new password (or rename) for a hospital login.
  router.patch('/hospital-logins/:id', requireAuth, async (req, res, next) => {
    try {
      const user = await db.adminUser.findUnique({ where: { id: Number(req.params.id) } });
      if (!user || !user.hospital) return res.status(404).json({ error: 'No such hospital login' });
      const data = {};
      if (req.body?.password !== undefined) {
        if (String(req.body.password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
        data.passwordHash = await bcrypt.hash(String(req.body.password), 10);
      }
      if (req.body?.name !== undefined) data.name = String(req.body.name).trim().slice(0, 80) || user.name;
      const updated = await db.adminUser.update({ where: { id: user.id }, data });
      res.json(publicUser(updated));
    } catch (e) { next(e); }
  });

  router.delete('/hospital-logins/:id', requireAuth, async (req, res, next) => {
    try {
      const user = await db.adminUser.findUnique({ where: { id: Number(req.params.id) } });
      if (!user || !user.hospital) return res.status(404).json({ error: 'No such hospital login' });
      await db.adminUser.delete({ where: { id: user.id } });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = authRouter();
module.exports.authRouter = authRouter;
