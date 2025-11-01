import db, { resetDB } from './db/schema.js';
import { now, cachePurge } from './js/util.js';
import { CACHE_NAME } from './js/const.js';


// Helper functions
// ------------------------------------

const cleanUrl = function (raw) {
    try {
        const u = new URL(raw.trim());

        // normalise scheme & host
        u.protocol = u.protocol.toLowerCase();
        u.hostname = u.hostname.toLowerCase();

        // drop default ports
        if ((u.protocol === 'http:' && u.port === '80') ||
            (u.protocol === 'https:' && u.port === '443')) {
            u.port = '';
        }

        // discard query & hash
        u.search = '';
        u.hash = '';

        return u.toString();
    } catch (_) {
        // fallback: strip everything after ? or #
        return raw.split(/[?#]/)[0];
    }
}

async function addOrUpdateNotebook(url, { name, collectionName, textNote = '' }) {
    const cleanedUrl = cleanUrl(url);
    db.open();
    const existing = await db.notebooks.where('url').equals(cleanedUrl).first();
    console.log(existing);

    const noteId = await db.notes.add({
        notebookUrl: cleanedUrl,
        textOg: textNote,
        textFin: '',
        modifiedLvl: 0
    });

    console.log('Created note with ID:', noteId);

    if (!existing) {
        console.log("Creating new notebook for URL:", cleanedUrl);
        // Add new notebook
        await db.notebooks.add({
            url: cleanedUrl,
            name: cleanedUrl, // Initial name is the URL
            collectionName,
            dateAdded: now(),
            dateModified: now(),
            noteIds: [noteId]
        });
    } else {
        console.log("Updating existing notebook for URL:", cleanedUrl);
        // Update existing notebook
        const updatedIds = (existing.noteIds).concat(noteId);
        console.log('Updated note IDs:', updatedIds);

        await db.notebooks.update(existing.url, {
            noteIds: updatedIds,
            dateModified: now()
        });
    }
}

async function saveSelectionToNotebook(url, title, text) {
    try {
        await addOrUpdateNotebook(url, {
            name: "New Notebook",
            collectionName: "Temporary",
            textNote: text,
        });
        console.log(`[Tab] ${title} - [URL] ${url} - [Note] ${text}`);
    } catch (e) {
        console.error("Notebook error:", e.stack);
    }
}

// Background script below
// ------------------------------------

//  On install [1]: DB setup & model cache
chrome.runtime.onInstalled.addListener((details) => {
    if (caches) cachePurge(CACHE_NAME).then((res) => console.log("Cache purge res: ", res));

    chrome.storage.sync.set({ sidepanelPath: '/sidepanels/welcome.html' });

    (async () => {
        try {
            // Delete the DB each install/update (for dev only)
            console.log("Deleting existing database...");
            await resetDB();

            // Create and initialize
            console.log("Initializing database...");

            // Seed the default Types
            db.transaction('rw', db.types, async () => {
                const count = db.types.count();
                if (count === 0) {
                    db.types.bulkAdd([
                        { name: 'Temporary', removable: false, color: '#000000' },
                        { name: 'Article', removable: false, color: '#ff6b6b' },
                        { name: 'Video', removable: false, color: '#4dabf7' },
                        { name: 'Paper', removable: false, color: '#51cf66' },
                        { name: 'Misc', removable: false, color: '#ffd43b' },
                        { name: 'Lexicon', removable: false, color: '#845ef7' },
                        { name: 'Non-web', removable: false, color: '#868e96' }
                    ]);
                }
            });

            console.log('Database initialized.');
        } catch (err) {
            console.error('Error initializing DB:', err);
        }
    })();
});

// On install [2]: Setup context menu & side panel behavior
chrome.runtime.onInstalled.addListener((details) => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

    chrome.contextMenus.create({
        id: "save-to-notepad",
        title: "Save selected text to Notepad",
        contexts: ["selection"], // Can be "all", "page", "selection", "link", "editable", "image", "video", "audio"
    });

    chrome.contextMenus.onClicked.addListener(async (info, tab) => {
        if (info.menuItemId === "save-to-notepad") {
            await saveSelectionToNotebook(info.frameUrl, tab.title, info.selectionText);
        }
    });
});

//  On startup: Load correct side-panel
chrome.runtime.onStartup.addListener(async () => {
    const { sidepanelPath } = await chrome.storage.sync.get('sidepanelPath');
    if (sidepanelPath) {
        chrome.sidePanel.setOptions({
            path: sidepanelPath,
            enabled: true
        });
    }
});
