INSERT INTO action_type (code, title, delta_health, delta_happiness, delta_hunger, delta_energy) VALUES
  ('feed', 'Кормить',    5,  2, -25,  5),
  ('pet',  'Погладить',  2, 15,   0,  2),
  ('play', 'Играть',     3, 20,  10, -15);

INSERT INTO user (nickname) VALUES ('demo'), ('snorkmaiden');
INSERT INTO pet (user_id, name) VALUES (1, 'Муми-тролль'), (2, 'Снорк');
INSERT INTO pet_state (pet_id, health, happiness, hunger, energy) VALUES
  (1, 100, 100, 0, 100),
  (2,  80,  90, 20, 75);
