-- ResQLink Smart Disaster Relief Coordination System
-- Supabase PostgreSQL Schema & Initial Seed Data
-- Run this script in your Supabase Dashboard -> SQL Editor

-- 1. Users
CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) CHECK (role IN ('affected', 'volunteer', 'donor', 'admin')) DEFAULT 'affected',
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Emergency Requests
CREATE TABLE IF NOT EXISTS public.emergency_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    emergency_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    priority VARCHAR(20) CHECK (priority IN ('critical', 'high', 'medium', 'low')) DEFAULT 'high',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    address VARCHAR(255),
    people_count INTEGER DEFAULT 1,
    contact_phone VARCHAR(20),
    image_data TEXT,
    ai_classification TEXT,
    status VARCHAR(30) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Volunteers
CREATE TABLE IF NOT EXISTS public.volunteers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    skills VARCHAR(255) DEFAULT 'General Rescue',
    availability BOOLEAN DEFAULT TRUE,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    verified BOOLEAN DEFAULT FALSE,
    completed_tasks INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Donations
CREATE TABLE IF NOT EXISTS public.donations (
    id SERIAL PRIMARY KEY,
    donor_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) DEFAULT 0,
    donation_type VARCHAR(100) NOT NULL,
    item_name VARCHAR(150),
    quantity INTEGER DEFAULT 1,
    unit VARCHAR(30),
    notes TEXT,
    receipt_code VARCHAR(50) UNIQUE,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Messages
CREATE TABLE IF NOT EXISTS public.messages (
    id SERIAL PRIMARY KEY,
    sender_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    receiver_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
    room_id VARCHAR(100),
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Relief Resources
CREATE TABLE IF NOT EXISTS public.resources (
    id SERIAL PRIMARY KEY,
    resource_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) DEFAULT 'General',
    quantity INTEGER DEFAULT 0,
    unit VARCHAR(30) DEFAULT 'units',
    min_threshold INTEGER DEFAULT 50,
    location VARCHAR(255) DEFAULT 'Central Relief Hub',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Resource Transaction Audit Log
CREATE TABLE IF NOT EXISTS public.resource_transactions (
    id SERIAL PRIMARY KEY,
    resource_id INTEGER NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
    change_amount INTEGER NOT NULL,
    transaction_type VARCHAR(30) NOT NULL,
    notes VARCHAR(255),
    performed_by INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Relief Camps & Medical Centers
CREATE TABLE IF NOT EXISTS public.relief_camps (
    id SERIAL PRIMARY KEY,
    camp_name VARCHAR(150) NOT NULL,
    camp_type VARCHAR(40) DEFAULT 'camp',
    address VARCHAR(255),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    capacity INTEGER DEFAULT 100,
    available_places INTEGER DEFAULT 100,
    contact_phone VARCHAR(20),
    status VARCHAR(30) DEFAULT 'active'
);

-- 9. Rescue Tasks
CREATE TABLE IF NOT EXISTS public.rescue_tasks (
    id SERIAL PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
    volunteer_id INTEGER NOT NULL REFERENCES public.volunteers(id) ON DELETE CASCADE,
    task_status VARCHAR(30) DEFAULT 'assigned',
    completion_notes TEXT,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Hazard Zones & Weather Advisories
CREATE TABLE IF NOT EXISTS public.hazard_zones (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    hazard_type VARCHAR(60) NOT NULL,
    severity VARCHAR(30) DEFAULT 'high',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    radius_meters INTEGER DEFAULT 1500,
    advisory TEXT,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Allow the Express backend (using publishable key) to read/write tables.
-- For production lockdown, add SUPABASE_SERVICE_ROLE_KEY in server/.env and enable RLS policies.
ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.relief_camps DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_zones DISABLE ROW LEVEL SECURITY;

-- Seed Demo Users (password for all: Password123!)
INSERT INTO public.users (id, name, email, password, phone, role, language) VALUES
(1, 'Command Coordinator', 'admin@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000001', 'admin', 'en'),
(2, 'Arjun Rao', 'arjun.volunteer@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000002', 'volunteer', 'kn'),
(3, 'Dr. Priya Nair', 'priya.medic@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000003', 'volunteer', 'en'),
(4, 'Karthik Gowda', 'karthik.logistics@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000004', 'volunteer', 'kn'),
(5, 'Ravi Kumar', 'ravi.citizen@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000005', 'affected', 'en'),
(6, 'Lakshmi Devi', 'lakshmi@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000006', 'affected', 'hi'),
(7, 'Meera Sharma', 'meera.donor@resqlink.org', '$2a$10$oCq5/2ZY.OZb4PiKBKoDTueXmR9P8hSiY7wwkEd2WTMekSmnm/whu', '+91-9800000007', 'donor', 'en')
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.volunteers (id, user_id, skills, availability, latitude, longitude, verified, completed_tasks) VALUES
(1, 2, 'Flood Rescue, Boat Operations, First Aid', TRUE, 12.9410, 77.6210, TRUE, 7),
(2, 3, 'Medical Emergency, Trauma Care, Triage', TRUE, 12.9615, 77.5855, TRUE, 11),
(3, 4, 'Food & Water Distribution, Shelter Setup, Landslide', TRUE, 13.0210, 77.5900, TRUE, 5)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.emergency_requests (id, user_id, emergency_type, description, priority, latitude, longitude, address, people_count, contact_phone, ai_classification, status) VALUES
(1, 5, 'Flood', 'Flood water has entered my house near Bellandur Lake. Four people including an elderly person are trapped on the first floor.', 'critical', 12.9365, 77.6682, 'Bellandur Main Rd, Bengaluru', 4, '+91-9800000005', '{"suggestedType":"Flood","suggestedPriority":"critical","confidence":0.94,"extractedPeopleCount":4,"suggestedAction":"Immediate water rescue boat dispatch and coordinator verification."}', 'assigned'),
(2, 6, 'Medical Emergency', 'Two people injured during wall collapse after heavy rain, urgent insulin and trauma dressing needed.', 'high', 12.9588, 77.5912, 'Shantinagar Cross, Bengaluru', 2, '+91-9800000006', '{"suggestedType":"Medical Emergency","suggestedPriority":"high","confidence":0.91,"extractedPeopleCount":2,"suggestedAction":"Dispatch mobile medical responder with trauma kit."}', 'in_progress'),
(3, 5, 'Food & Water Shortage', '18 residents sheltered in school building without clean drinking water or infant food since last night.', 'high', 13.0124, 77.5810, 'RT Nagar Block 2, Bengaluru', 18, '+91-9800000005', '{"suggestedType":"Food & Water Shortage","suggestedPriority":"high","confidence":0.88,"extractedPeopleCount":18,"suggestedAction":"Assign logistics unit for clean water & food packet delivery."}', 'verified'),
(4, 6, 'Fire', 'Electrical short-circuit triggered warehouse fire near Peenya lane, heavy smoke with 6 workers nearby.', 'critical', 13.0281, 77.5208, 'Peenya 2nd Stage, Bengaluru', 6, '+91-9800000006', '{"suggestedType":"Fire","suggestedPriority":"critical","confidence":0.96,"extractedPeopleCount":6,"suggestedAction":"Immediate fire & evacuation alert."}', 'pending')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.rescue_tasks (id, request_id, volunteer_id, task_status, completion_notes) VALUES
(1, 1, 1, 'assigned', NULL),
(2, 2, 2, 'in_progress', 'En route with trauma kit and insulin supply.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.resources (id, resource_name, category, quantity, unit, min_threshold, location) VALUES
(1, 'Drinking Water', 'Water', 500, 'bottles', 150, 'Central Hub - Bengaluru'),
(2, 'Food Packets', 'Food', 250, 'packets', 100, 'Central Hub - Bengaluru'),
(3, 'Medical Kits', 'Medicine', 75, 'kits', 60, 'Victoria Medical Depot'),
(4, 'Blankets', 'Shelter', 120, 'pieces', 50, 'North Relief Camp'),
(5, 'Clothes', 'Clothing', 180, 'sets', 60, 'South Community Center')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.relief_camps (id, camp_name, camp_type, address, latitude, longitude, capacity, available_places, contact_phone, status) VALUES
(1, 'Koramangala Indoor Stadium Safe Zone', 'camp', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 450, 210, '+91-80-25530001', 'active'),
(2, 'Victoria Emergency Medical Center', 'hospital', 'Fort Rd, Kalasipalyam, Bengaluru', 12.9634, 77.5742, 300, 85, '+91-80-26701150', 'active'),
(3, 'Hebbal Community Relief Shelter', 'safe_zone', 'Bellary Rd, Hebbal, Bengaluru', 13.0358, 77.5970, 320, 175, '+91-80-23334411', 'active'),
(4, 'Manipal Trauma & Rescue Hospital', 'hospital', 'HAL Old Airport Rd, Bengaluru', 12.9592, 77.6480, 250, 62, '+91-80-25024444', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.hazard_zones (id, title, hazard_type, severity, latitude, longitude, radius_meters, advisory, active) VALUES
(1, 'Bellandur Lake Overflow Zone', 'Flood', 'critical', 12.9372, 77.6695, 1800, 'Heavy waterlogging along Outer Ring Road underpasses. Avoid low-lying roads.', TRUE),
(2, 'Peenya Industrial Smoke Advisory', 'Fire', 'high', 13.0285, 77.5197, 1100, 'Fire response active. Maintain 1km clearance.', TRUE),
(3, 'Kengeri Heavy Rain Alert', 'Weather', 'medium', 12.9177, 77.4833, 2200, 'IMD Orange Alert: Heavy rainfall expected over next 6 hours.', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.donations (id, donor_id, amount, donation_type, item_name, quantity, unit, notes, receipt_code, status) VALUES
(1, 7, 15000, 'Money', 'Emergency Relief Fund', 1, 'INR', 'For flood rescue boats & food packets', 'RQL-2026-8410', 'received'),
(2, 7, 0, 'Water', 'Bottled Drinking Water', 120, 'bottles', 'Delivered to Koramangala Hub', 'RQL-2026-8411', 'distributed')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.messages (id, sender_id, receiver_id, room_id, message) VALUES
(1, 1, NULL, 'group:coordination', 'All rescue teams: Bellandur sector water levels rising. Prioritize first-floor evacuations.'),
(2, 2, NULL, 'group:coordination', 'Copy Command. Inflatable boat unit #2 approaching Bellandur Main Rd now.')
ON CONFLICT (id) DO NOTHING;

-- Sync PostgreSQL sequences so subsequent inserts auto-increment cleanly
SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM public.users), 1));
SELECT setval('volunteers_id_seq', COALESCE((SELECT MAX(id) FROM public.volunteers), 1));
SELECT setval('emergency_requests_id_seq', COALESCE((SELECT MAX(id) FROM public.emergency_requests), 1));
SELECT setval('rescue_tasks_id_seq', COALESCE((SELECT MAX(id) FROM public.rescue_tasks), 1));
SELECT setval('resources_id_seq', COALESCE((SELECT MAX(id) FROM public.resources), 1));
SELECT setval('relief_camps_id_seq', COALESCE((SELECT MAX(id) FROM public.relief_camps), 1));
SELECT setval('hazard_zones_id_seq', COALESCE((SELECT MAX(id) FROM public.hazard_zones), 1));
SELECT setval('donations_id_seq', COALESCE((SELECT MAX(id) FROM public.donations), 1));
SELECT setval('messages_id_seq', COALESCE((SELECT MAX(id) FROM public.messages), 1));
