import Dexie from "./dexie-wrapper.mjs";

export const DB_NAME = 'agendaDB';

// Create Dexie instance with schema
const db = new Dexie(DB_NAME);
db.version(1).stores({
    types: '++id, name, removable', // color
    collections: '&name, typeId',
    notebooks: '&url, name, dateAdded, dateModified, collectionName', // noteIds
    notes: '++id, notebookUrl, textOg, textFin, modifiedLvl'
});

export default db;

// dev helper – delete the whole DB and start fresh
export async function resetDB() {
    await db.close();  // ensure the connection is closed
    await Dexie.delete(DB_NAME);  // now delete the DB file
}
