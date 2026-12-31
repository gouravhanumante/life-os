CREATE TABLE body_weights (
  measured_on date PRIMARY KEY,
  weight_kg numeric(5, 2) NOT NULL CHECK (weight_kg > 0)
);

-- One row at most: there is a single user with a single current goal.
CREATE TABLE weight_goal (
  only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  target_kg numeric(5, 2) NOT NULL CHECK (target_kg > 0),
  target_date date NOT NULL
);
