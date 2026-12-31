CREATE TABLE exercises (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (name <> '')
);
CREATE UNIQUE INDEX exercises_name_key ON exercises (lower(name));

CREATE TABLE workouts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  performed_on date NOT NULL,
  notes text
);
CREATE INDEX workouts_performed_on_idx ON workouts (performed_on DESC, id DESC);

CREATE TABLE workout_sets (
  workout_id bigint NOT NULL REFERENCES workouts ON DELETE CASCADE,
  position integer NOT NULL,
  exercise_id bigint NOT NULL REFERENCES exercises,
  reps integer NOT NULL CHECK (reps > 0),
  weight_kg numeric(6, 2) NOT NULL CHECK (weight_kg >= 0),
  PRIMARY KEY (workout_id, position)
);
CREATE INDEX workout_sets_exercise_id_idx ON workout_sets (exercise_id);
