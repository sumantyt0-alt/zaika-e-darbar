# Smart QR Restaurant System
## Setup
1. Install Node.js 18+ (nodejs.org)
2. `cd qr-restaurant && npm install`
3. `cp .env.example .env` and edit (BASE_URL = your PC's LAN IP or domain, ADMIN_PASS, Google review link)
4. `npm start`
## URLs
- Customer: /t/1 , /t/2 ... (one QR per table)
- Kitchen: /kitchen.html
- Admin: /admin.html (generate & print QRs here)
## Deploy
Render / Railway: push to GitHub, build `npm install`, start `npm start`, set env vars. Set BASE_URL to the public https URL, then reprint QRs.
