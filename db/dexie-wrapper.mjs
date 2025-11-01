import './dexie.min.js';

// In service workers, Dexie should be available on self after importing
// Try multiple global contexts in case of different environments
const Dexie = (typeof self !== 'undefined' && self.Dexie) 
    || (typeof globalThis !== 'undefined' && globalThis.Dexie)
    || (typeof global !== 'undefined' && global.Dexie);

if (!Dexie) {
    throw new Error('Dexie not found. Ensure dexie.min.js is properly loaded.');
}

export default Dexie;
