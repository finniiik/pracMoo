import { Router } from 'express';
import { db, clamp } from '../db.js';

const router = Router();

const ACTIONS = ['feed', 'pet', 'play'];

function getUserId(req) {
  const raw = req.get('x-user-id') || req.query.userId || req.body?.userId;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function loadPet(userId) {
  return db.prepare(`
    SELECT p.id AS pet_id, p.name,
           s.health, s.happiness, s.hunger, s.energy, s.updated_at
    FROM pet p JOIN pet_state s ON s.pet_id = p.id
    WHERE p.user_id = ?
  `).get(userId);
}

function toApi(row) {
  return {
    name: row.name,
    health: row.health,
    happiness: row.happiness,
    hunger: row.hunger,
    energy: row.energy,
    updatedAt: row.updated_at,
  };
}

function applyDecay(row) {
  const now = Date.now();
  const last = new Date(row.updated_at.replace(' ', 'T') + 'Z').getTime() || now;
  const minutes = Math.max(0, (now - last) / 60000);
  if (minutes < 0.1) return row;

  row.hunger = clamp(row.hunger + minutes / 5);
  row.energy = clamp(row.energy + minutes / 3);
  if (row.hunger > 80) {
    row.health    = clamp(row.health    - minutes * 0.5);
    row.happiness = clamp(row.happiness - minutes * 0.3);
  }
  const iso = new Date(now).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare(`UPDATE pet_state SET health=?, happiness=?, hunger=?, energy=?, updated_at=?
              WHERE pet_id=?`)
    .run(row.health, row.happiness, row.hunger, row.energy, iso, row.pet_id);
  row.updated_at = iso;
  return row;
}

router.get('/', (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ error: 'Не авторизован' });
  const row = loadPet(userId);
  if (!row) return res.status(404).json({ error: 'Питомец не найден' });
  applyDecay(row);
  res.json(toApi(row));
});

router.post('/action', (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ error: 'Не авторизован' });
  const type = String(req.body?.type || '');
  if (!ACTIONS.includes(type)) return res.status(400).json({ error: 'Unknown action type' });

  const row = loadPet(userId);
  if (!row) return res.status(404).json({ error: 'Питомец не найден' });

  applyDecay(row);
  const delta = db.prepare(`SELECT delta_health AS health, delta_happiness AS happiness,
                                   delta_hunger AS hunger, delta_energy AS energy
                            FROM action_type WHERE code = ?`).get(type);

  row.health    = clamp(row.health    + delta.health);
  row.happiness = clamp(row.happiness + delta.happiness);
  row.hunger    = clamp(row.hunger    + delta.hunger);
  row.energy    = clamp(row.energy    + delta.energy);
  const iso = new Date().toISOString().replace('T', ' ').slice(0, 19);

  const tx = db.transaction(() => {
    db.prepare(`UPDATE pet_state SET health=?, happiness=?, hunger=?, energy=?, updated_at=?
                WHERE pet_id=?`)
      .run(row.health, row.happiness, row.hunger, row.energy, iso, row.pet_id);
    db.prepare(`INSERT INTO action_log
                (pet_id, action_code, state_health, state_happiness, state_hunger, state_energy, at)
                VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(row.pet_id, type, row.health, row.happiness, row.hunger, row.energy, iso);
  });
  tx();
  row.updated_at = iso;
  res.json({ pet: toApi(row), delta });
});

router.post('/reset', (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ error: 'Не авторизован' });
  const row = loadPet(userId);
  if (!row) return res.status(404).json({ error: 'Питомец не найден' });
  const iso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  db.prepare(`UPDATE pet_state SET health=100, happiness=100, hunger=0, energy=100, updated_at=?
              WHERE pet_id=?`).run(iso, row.pet_id);
  const fresh = loadPet(userId);
  res.json({ pet: toApi(fresh), delta: {} });
});

export default router;
