// Self-hosted faces for the two stacks in tokens.ts (DESIGN.md section 4). Latin subset only, and
// only the weights the styles ask for. Vite bundles the files, so nothing loads from a font CDN.
// Imported once from main.tsx; tests never load it.
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400-italic.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
