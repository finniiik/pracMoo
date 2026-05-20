import { Router } from 'express';
import { db } from '../db.js';

const router = Router();
const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_\- ]{2,24}$/;

const INITIAL_STATE = { health: 100, happiness: 100, hunger: 0, energy: 100 };

router.post('/login', (req, res) => {
  const nickname = String(req.body?.nickname || '').trim();
  if (!NICK_RE.test(nickname)) {
    return res.status(400).json({ error: 'Никнейм: 2–24 символа (буквы, цифры, _, -, пробел)' });
  }

  let user = db.prepare('SELECT id, nickname FROM user WHERE nickname = ?').get(nickname);
  let created = false;
  if (!user) {
    const r = db.prepare('INSERT INTO user (nickname) VALUES (?)').run(nickname);
    user = { id: r.lastInsertRowid, nickname };
    const pr = db.prepare('INSERT INTO pet (user_id) VALUES (?)').run(user.id);
    db.prepare(`INSERT INTO pet_state (pet_id, health, happiness, hunger, energy)
                VALUES (?, ?, ?, ?, ?)`)
      .run(pr.lastInsertRowid,
           INITIAL_STATE.health, INITIAL_STATE.happiness,
           INITIAL_STATE.hunger, INITIAL_STATE.energy);
    created = true;
  }
  res.json({ userId: user.id, nickname: user.nickname, created });
});

export default router;
