# Flushr

A fast, mobile-first Comfort Room (CR) finder and walking navigation web app built with React, Vite, Tailwind CSS, OpenStreetMap, and Supabase. Designed for quick relief in urgent moments—complete with bidet filters, cleanliness ratings, custom pin dropping, cloud persistence, and live turn-by-turn walking directions.

## Features

* **Live Area Scanning (OpenStreetMap / Overpass API)**
  * Automatically scans your current map grid cell for nearby public restrooms.
  * Optional **"Include Gas Stations & Malls"** toggle to surface fallback pit stops when dedicated public CRs are scarce.
  * Pan anywhere on the map and tap **"Search this area"** to scan new neighborhoods, with automatic exponential backoff retries on network hiccups.

* **Smart CR Filtering**
  * **All CRs** — Every discovered and saved restroom nearby.
  * **Bidet Only** — Filters strictly for restrooms confirmed to have a bidet.
  * **Verified by Us** — Shows custom pins added or verified by you.
  * **Free Access** — Excludes paid restrooms.
  * **Has Tissue** — Filters for restrooms stocked with toilet paper.
  * **PWD-Accessible** — Highlights accessible facilities.
  * **4★ & Up** — Filters for top-rated cleanliness.

* **One-Tap "Nearest CR" & Turn-by-Turn Walking Navigation**
  * Instantly locates and selects the closest matching restroom (prioritizing dedicated CRs over fallback pit stops).
  * Live walking route guidance with distance, ETA, automatic step advancement as you move, and off-route rerouting.

* **Custom Pin Management, Supabase Sync & JSON Backup**
  * Drop new pins at your current GPS coordinates or tap anywhere on the map to place one manually.
  * Upgrade existing OpenStreetMap pins into custom verified entries with floor notes, cleanliness ratings, and amenity tags.
  * **Supabase Integration** with schema support for persistent custom pin storage across devices.
  * **JSON Export & Import** (`flushr-pins.json`) to easily back up or share your curated list of spots.
  * Native Web Share API integration (with clipboard fallback) to send Google Maps links and floor notes in one tap.

* **Privacy & Developer Controls**
  * Toggle **Location On / Off** at any time without losing map browsing functionality.
  * Built-in **Light & Dark Mode** with automatic `theme-color` meta updates.
  * **Dev Mode** (in development builds) allowing you to tap anywhere on the map to simulate GPS movement and test live walking navigation.

## Project Structure

```text
├── src/
│   ├── components/
│   │   ├── MapView.jsx          # Interactive map rendering, markers, route polylines, and gestures
│   │   ├── PinForm.jsx          # Create/edit form for custom CR pins and amenity metadata
│   │   ├── RestroomSheet.jsx    # Bottom sheet displaying pin details, ratings, and quick actions
│   │   └── WalkNav.jsx          # Active turn-by-turn walking navigation overlay
│   ├── lib/
│   │   ├── pinIcon.js           # Custom SVG map marker icons based on pin type and status
│   │   ├── supabase.js          # Supabase client initialization
│   │   └── utils.js             # Haversine distance (`meters`), formatting (`fmtDist`), `eta`, and pin merging
│   ├── services/
│   │   ├── overpass.js          # Grid-cell caching and Overpass API queries for OSM restrooms
│   │   ├── routing.js           # Walking route calculation and off-route distance checks
│   │   └── storageService.js    # Pin CRUD operations, Supabase/local persistence, and JSON import/export
│   ├── App.jsx                  # Main app state, GPS tracking, filtering, and navigation loop
│   ├── config.js                # App name, default map center, and light/dark theme colors
│   ├── index.css                # Tailwind CSS directives, glassmorphism utilities, and theme styles
│   └── main.jsx                 # React DOM entry point
└── supabase/
    └── schema.sql               # Database table definitions and policies for custom CR pins
```

## Getting Started

### Prerequisites

* **Node.js** (v18 or higher recommended)
* **npm**, **pnpm**, or **yarn**
* A **Supabase** project (if syncing custom pins to the cloud)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/flushr.git
   cd flushr
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Supabase**
   * Create a new project in [Supabase](https://supabase.com/).
   * Run the contents of `supabase/schema.sql` in your Supabase SQL Editor to create the pins table and access rules.
   * Create a `.env` file in the root directory and add your Supabase credentials:
     ```env
     VITE_SUPABASE_URL=your_supabase_project_url
     VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
     ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Build for production**
   ```bash
   npm run build
   ```

## Configuration

Update `src/config.js` to customize your default fallback coordinates, branding, or theme palette:

```js
export const CONFIG = {
  appName: 'Flushr',
  defaultCenter: [14.6760, 121.0437], // Fallback coordinates when GPS is off
  theme: {
    accent: '#F0709B',
    lightBg: '#ffffff',
    darkBg: '#0f172a',
  },
};
```

## Tech Stack

* **Framework:** React + Vite
* **Styling:** Tailwind CSS (`src/index.css` glassmorphism UI, safe-area insets, dark mode)
* **Backend & Database:** Supabase (`src/lib/supabase.js`, `supabase/schema.sql`)
* **Icons:** Lucide React & Custom Map Pin SVGs (`src/lib/pinIcon.js`)
* **Map & Routing Data:** OpenStreetMap, Overpass API, and Walking Routing Service
