SELECT u.nickname, p.name, s.health, s.happiness, s.hunger, s.energy, s.updated_at
FROM user u
JOIN pet p       ON p.user_id = u.id
JOIN pet_state s ON s.pet_id  = p.id
WHERE u.nickname = 'demo';

SELECT al.at, at_.title,
       al.state_health, al.state_happiness, al.state_hunger, al.state_energy
FROM action_log al
JOIN action_type at_ ON at_.code   = al.action_code
JOIN pet p           ON p.id       = al.pet_id
JOIN user u          ON u.id       = p.user_id
WHERE u.nickname = 'demo'
ORDER BY al.at DESC
LIMIT 10;

SELECT at_.title, COUNT(*) AS cnt
FROM action_log al
JOIN action_type at_ ON at_.code = al.action_code
JOIN pet p           ON p.id     = al.pet_id
JOIN user u          ON u.id     = p.user_id
WHERE u.nickname = 'demo'
GROUP BY at_.title
ORDER BY cnt DESC;

SELECT u.nickname, p.name, s.health, s.energy
FROM user u
LEFT JOIN pet p       ON p.user_id = u.id
LEFT JOIN pet_state s ON s.pet_id  = p.id
ORDER BY u.created_at;

SELECT u.nickname, p.name, s.hunger, s.health
FROM pet_state s
JOIN pet p  ON p.id      = s.pet_id
JOIN user u ON u.id      = p.user_id
WHERE s.hunger > 70 OR s.health < 30;

UPDATE pet_state
SET health = 100, happiness = 100, hunger = 0, energy = 100, updated_at = datetime('now')
WHERE pet_id = (SELECT id FROM pet WHERE user_id =
                (SELECT id FROM user WHERE nickname = 'demo'));

DELETE FROM action_log
WHERE at < datetime('now', '-30 days');
