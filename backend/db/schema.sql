-- Šema rekonstruisana iz SQL upita u kodu, za testove i lokalni razvoj.
-- Produkcijska Supabase baza može da se razlikuje u tipovima i ograničenjima.
-- Ne pokretati nad postojećom bazom.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) NOT NULL UNIQUE,
  password_hash varchar(100) NOT NULL,
  name varchar(100),
  role varchar(20) NOT NULL DEFAULT 'turista',
  phone varchar(30),
  city varchar(100),
  verification_token varchar(64),
  is_verified boolean NOT NULL DEFAULT false
);

CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role varchar(20) NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE apartments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES users(id),
  name varchar(150) NOT NULL,
  city varchar(100),
  address varchar(300),
  description text,
  type varchar(50),
  price_per_night numeric,
  price_rules jsonb,
  lat numeric,
  lng numeric,
  owner_name varchar(100),
  owner_email varchar(254),
  owner_phone varchar(30),
  for_sale boolean NOT NULL DEFAULT false,
  max_guests integer,
  amenities text[],
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE apartment_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  apartment_id uuid NOT NULL REFERENCES apartments(id),
  image_url text NOT NULL
);

CREATE TABLE apartment_access (
  apartment_id uuid NOT NULL REFERENCES apartments(id),
  user_id uuid NOT NULL REFERENCES users(id),
  PRIMARY KEY (apartment_id, user_id)
);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  apartment_id uuid NOT NULL REFERENCES apartments(id),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status varchar(20) NOT NULL,
  total_price numeric NOT NULL,
  guest_name varchar(100),
  guest_phone varchar(30),
  guests_count integer
);

CREATE TABLE chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150),
  type varchar(20) NOT NULL,
  city varchar(100),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chat_members (
  chat_id uuid NOT NULL REFERENCES chats(id),
  user_id uuid NOT NULL REFERENCES users(id),
  status varchar(20) NOT NULL,
  last_read_at timestamptz,
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES chats(id),
  sender_id uuid NOT NULL REFERENCES users(id),
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  title varchar(200) NOT NULL,
  description text,
  apartment varchar(200),
  location varchar(200),
  status varchar(20) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
