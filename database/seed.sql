-- ResQLink Sample Seed Data (optional for MySQL Workbench; SQLite auto-seeds on first boot)
USE resqlink;

INSERT IGNORE INTO resources (id, resource_name, category, quantity, unit, min_threshold, location) VALUES
(1, 'Drinking Water', 'Water', 500, 'bottles', 150, 'Central Hub - Bengaluru'),
(2, 'Food Packets', 'Food', 250, 'packets', 100, 'Central Hub - Bengaluru'),
(3, 'Medical Kits', 'Medicine', 75, 'kits', 40, 'City General Hospital Depot'),
(4, 'Blankets', 'Shelter', 120, 'pieces', 50, 'North Relief Camp'),
(5, 'Clothes', 'Clothing', 180, 'sets', 60, 'South Community Center');

INSERT IGNORE INTO relief_camps (id, camp_name, camp_type, address, latitude, longitude, capacity, available_places, contact_phone, status) VALUES
(1, 'Koramangala Indoor Stadium Safe Zone', 'camp', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 450, 210, '+91-80-25530001', 'active'),
(2, 'Victoria Emergency Medical Center', 'hospital', 'Fort Rd, Kalasipalyam, Bengaluru', 12.9634, 77.5742, 300, 85, '+91-80-26701150', 'active'),
(3, 'Hebbal Community Relief Shelter', 'safe_zone', 'Bellary Rd, Hebbal, Bengaluru', 13.0358, 77.5970, 320, 175, '+91-80-23334411', 'active'),
(4, 'Manipal Trauma & Rescue Hospital', 'hospital', 'HAL Old Airport Rd, Bengaluru', 12.9592, 77.6480, 250, 62, '+91-80-25024444', 'active');

INSERT IGNORE INTO hazard_zones (id, title, hazard_type, severity, latitude, longitude, radius_meters, advisory, active) VALUES
(1, 'Bellandur Lake Overflow Zone', 'Flood', 'critical', 12.9372, 77.6695, 1800, 'Heavy waterlogging along Outer Ring Road underpasses. Avoid low-lying roads.', TRUE),
(2, 'Peenya Industrial Transformer Hazard', 'Fire', 'high', 13.0285, 77.5197, 1100, 'Smoke advisory active. Emergency fire units on site.', TRUE),
(3, 'Kengeri Flash Flood Advisory', 'Weather', 'medium', 12.9177, 77.4833, 2200, 'IMD Orange Alert: Heavy rainfall expected over next 6 hours.', TRUE);
