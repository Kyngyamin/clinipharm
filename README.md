
# Clinipharm

**Local Network Clinic Management System**

Clinipharm is a clinic management application designed to operate on a local Ethernet network, allowing multiple workstations to access and synchronize clinic data through a central server.

## Features

- Centralized local server
- Support for up to 10 client workstations
- Automatic data synchronization
- Real-time notifications using Server-Sent Events (SSE)
- Central JSON data storage
- Local browser backup
- Revision-based conflict detection
- Offline local network operation without Internet access

## Architecture

- **Server:** Node.js
- **Client:** HTML, CSS and JavaScript
- **Communication:** HTTP and Server-Sent Events
- **Storage:** Central JSON file and browser local storage
- **Network:** Local Ethernet network

## Installation

### Requirements

- Node.js LTS
- Windows PC
- Local Ethernet network

### Server setup

1. Copy the project folder to the server computer.
2. Install Node.js LTS.
3. Run `start-clinipharm.bat`.
4. Open `http://localhost:8080`.

### Client setup

1. Connect client computers to the same local network.
2. Find the server's LAN IP address using `ipconfig`.
3. Open the application using:

   `http://SERVER-IP:8080`

Example:

`http://192.168.1.20:8080`

## Data Storage

The central server stores application data in:

`data/clinipharm-state.json`

Each browser also maintains a local backup.

If the server becomes unavailable, local browser data remains available, but changes are not centralized until the server is restored.

## Concurrency Management

The application uses a revision-based mechanism to detect simultaneous modifications and prevent silent overwriting of central data.

## Project Status

Development project — local network deployment.

## Author

Youssef Sylla

Computer Science Student — Aube Nouvelle University  
Burkina Faso

GitHub: https://github.com/Kyngyamin
