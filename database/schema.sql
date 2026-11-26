-- ResQLink Smart Disaster Relief Coordination System
-- MySQL 8+ Database Schema (compatible with MySQL Workbench)

CREATE DATABASE IF NOT EXISTS resqlink;
USE resqlink;

-- A. Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    role ENUM('affected', 'volunteer', 'donor', 'admin') DEFAULT 'affected',
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- B. Emergency requests
CREATE TABLE IF NOT EXISTS emergency_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    emergency_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    priority ENUM('critical', 'high', 'medium', 'low') DEFAULT 'high',
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    address VARCHAR(255),
    people_count INT DEFAULT 1,
    contact_phone VARCHAR(20),
    image_data LONGTEXT,
    ai_classification TEXT,
    status VARCHAR(30) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- C. Volunteer records
CREATE TABLE IF NOT EXISTS volunteers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    skills VARCHAR(255) DEFAULT 'General Rescue',
    availability BOOLEAN DEFAULT TRUE,
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    verified BOOLEAN DEFAULT FALSE,
    completed_tasks INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- D. Donations
CREATE TABLE IF NOT EXISTS donations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    donor_id INT NOT NULL,
    amount DECIMAL(10,2) DEFAULT 0,
    donation_type VARCHAR(100) NOT NULL,
    item_name VARCHAR(150),
    quantity INT DEFAULT 1,
    unit VARCHAR(30),
    notes TEXT,
    receipt_code VARCHAR(50) UNIQUE,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
);

-- E. Messages
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    receiver_id INT NULL,
    room_id VARCHAR(100) DEFAULT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
);

-- F. Relief resources
CREATE TABLE IF NOT EXISTS resources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resource_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) DEFAULT 'General',
    quantity INT DEFAULT 0,
    unit VARCHAR(30) DEFAULT 'units',
    min_threshold INT DEFAULT 50,
    location VARCHAR(255) DEFAULT 'Central Relief Hub',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- F2. Resource transaction audit log
CREATE TABLE IF NOT EXISTS resource_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resource_id INT NOT NULL,
    change_amount INT NOT NULL,
    transaction_type VARCHAR(30) NOT NULL,
    notes VARCHAR(255),
    performed_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
    FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- G. Relief camps & medical centers
CREATE TABLE IF NOT EXISTS relief_camps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    camp_name VARCHAR(150) NOT NULL,
    camp_type VARCHAR(40) DEFAULT 'camp',
    address VARCHAR(255),
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    capacity INT DEFAULT 100,
    available_places INT DEFAULT 100,
    contact_phone VARCHAR(20),
    status VARCHAR(30) DEFAULT 'active'
);

-- H. Rescue tasks
CREATE TABLE IF NOT EXISTS rescue_tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL,
    volunteer_id INT NOT NULL,
    task_status VARCHAR(30) DEFAULT 'assigned',
    completion_notes TEXT,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES emergency_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (volunteer_id) REFERENCES volunteers(id) ON DELETE CASCADE
);

-- I. Hazard zones & weather advisories
CREATE TABLE IF NOT EXISTS hazard_zones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    hazard_type VARCHAR(60) NOT NULL,
    severity VARCHAR(30) DEFAULT 'high',
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    radius_meters INT DEFAULT 1500,
    advisory TEXT,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
