-- --- DATABASE SETUP ---
CREATE DATABASE IF NOT EXISTS hostel_maintenance_db;
USE hostel_maintenance_db;

-- --- DROP TABLES (Ensure correct FOREIGN KEY dependency order for smooth drops) ---
-- Drop tables in reverse dependency order: Requests -> Students/Technicians
DROP TABLE IF EXISTS Maintenance_Requests;
DROP TABLE IF EXISTS Students;
DROP TABLE IF EXISTS Admins;
DROP TABLE IF EXISTS Technicians;


-- --- 1. SCHEMA DEFINITION ---

-- Stores student information and login credentials
CREATE TABLE Students (
    student_id INT PRIMARY KEY AUTO_INCREMENT,
    reg_number VARCHAR(20) NOT NULL UNIQUE,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    hostel_name VARCHAR(100),
    room_number VARCHAR(10),
    level ENUM('100', '200', '300', '400') NOT NULL
);

-- Stores administrator information (hardcoded entry)
CREATE TABLE Admins (
    admin_id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50) DEFAULT 'Hostel',
    last_name VARCHAR(50) DEFAULT 'Admin'
);

-- Stores technician information who resolve the maintenance issues
CREATE TABLE Technicians (
    technician_id INT PRIMARY KEY AUTO_INCREMENT,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone_number VARCHAR(15),
    expertise VARCHAR(100)
);

-- Core table for storing all reported maintenance issues
CREATE TABLE Maintenance_Requests (
    request_id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT NOT NULL,
    -- Complaint details
    hostel_name VARCHAR(100) NOT NULL,
    room_number VARCHAR(10) NOT NULL,
    category ENUM('Plumbing', 'Electrical', 'Furniture', 'Infrastructure', 'Other') NOT NULL,
    description TEXT NOT NULL,
    image_path VARCHAR(255),
    
    -- Status and tracking
    status ENUM('Pending', 'In Progress', 'Resolved', 'Rejected') NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    assigned_to_id INT,
    resolved_at DATETIME,
    resolution_notes TEXT,
    
    FOREIGN KEY (student_id) REFERENCES Students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to_id) REFERENCES Technicians(technician_id) ON DELETE SET NULL
);


-- --- 2. DATA INSERTION ---

-- Insert Hardcoded Admin Credentials (admin@gmail.com, 12345678)
INSERT INTO Admins (email, password_hash)
VALUES ('admin@gmail.com', '12345678');

-- Insert Sample Students (Nigerian Names)
INSERT INTO Students (reg_number, first_name, last_name, email, password_hash, hostel_name, room_number, level) VALUES
('HND/18/CS/001', 'Tunde', 'Adebayo', 'tunde.adebayo@student.com', 'pass123', 'Male Hostel A', '101', '400'),
('ND/23/ME/045', 'Ngozi', 'Okoro', 'ngozi.okoro@student.com', 'pass456', 'Female Hostel B', '215', '100'),
('HND/20/EE/012', 'Chinedu', 'Eze', 'chinedu.eze@student.com', 'pass789', 'Male Hostel A', '305', '300'),
('ND/22/SLT/005', 'Fatima', 'Bello', 'fatima.bello@student.com', 'pass000', 'Female Hostel B', '402', '200');

-- Insert Sample Technicians
INSERT INTO Technicians (first_name, last_name, email, phone_number, expertise) VALUES
('John', 'Doe', 'john.doe@example.com', '08011112222', 'Electrical'),
('Segun', 'Oluwole', 'segun.oluwole@fixit.com', '08023456789', 'Plumbing');


-- Insert Initial Maintenance Requests
-- 1. Tunde Adebayo's Request (Pending) - Infrastructure
INSERT INTO Maintenance_Requests (student_id, hostel_name, room_number, category, description, image_path, status) VALUES
(
    (SELECT student_id FROM Students WHERE reg_number = 'HND/18/CS/001'),
    'Male Hostel A',
    '101',
    'Infrastructure',
    'The window latch in the room is broken and doesn\'t secure properly.',
    NULL,
    'Pending'
);

-- 2. Ngozi Okoro's Request (In Progress) - Plumbing
INSERT INTO Maintenance_Requests (student_id, hostel_name, room_number, category, description, image_path, status, assigned_to_id) VALUES
(
    (SELECT student_id FROM Students WHERE reg_number = 'ND/23/ME/045'),
    'Female Hostel B',
    '215',
    'Plumbing',
    'The shower tap in the bathroom is leaking constantly.',
    '/uploads/leaking_tap_2025.jpg',
    'In Progress',
    (SELECT technician_id FROM Technicians WHERE email = 'segun.oluwole@fixit.com')
);

-- 3. Chinedu Eze's Request (Resolved) - Electrical
INSERT INTO Maintenance_Requests (student_id, hostel_name, room_number, category, description, image_path, status, assigned_to_id, resolved_at, resolution_notes) VALUES
(
    (SELECT student_id FROM Students WHERE reg_number = 'HND/20/EE/012'),
    'Male Hostel A',
    '305',
    'Electrical',
    'The socket near the door is not working. I cannot charge my device.',
    NULL,
    'Resolved',
    (SELECT technician_id FROM Technicians WHERE email = 'john.doe@example.com'),
    NOW(),
    'Faulty wiring replaced and socket tested. Issue resolved successfully.'
);