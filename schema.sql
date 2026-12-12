-- Campus Maintenance Tracker
-- Database Schema
-- Developed by CH. Vasanth Keerthan

CREATE DATABASE IF NOT EXISTS campus_maintenance;

USE campus_maintenance;

CREATE TABLE IF NOT EXISTS maintenance_requests (
    request_id INT PRIMARY KEY AUTO_INCREMENT,
    location VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open'
);