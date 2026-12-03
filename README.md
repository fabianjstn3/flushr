# Flushr

```bash
npm install
npm run dev      # http://localhost:5173 (GPS needs HTTPS or localhost)
npm run build && npm run preview   # PWA service worker only runs in the production build
```

- Rename the app / change colors: `src/config.js` (also feeds the manifest, title and Tailwind).
- Swap storage to Supabase: only `src/services/storageService.js` changes.
- Overpass scanning and OSM tag parsing: `src/services/overpass.js`.
- App icon: replace `public/icon.svg`. For the most reliable "install" prompt on Android, also add 192/512 PNGs to the manifest in `vite.config.js`.
