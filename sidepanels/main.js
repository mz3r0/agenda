import db from '../db/schema.js';
await db.open();
import { CACHE_NAME, CACHE_KEY } from '../js/const.js';
import { summarizerOptions } from '../js/const.js';

// import { liveQuery } from '../db/dexie.mjs';
// const liveQuery = Dexie.liveQuery;

import {
    $, $id, $$,
    createEl,
    insertBeforeEl,
    isoToReadable,
    getPrevSibling,
    cacheRetrieve,
    diffSorted
} from '../js/util.js';

// Collection order
const collOrder = [
    'temporary',
    'article',
    'video',
    'paper',
    'misc',
    'lexicon',
    'custom',
    'nobweb'
];

const emptyMsg = [
    'Temporary',
    'Nothing here yet',
    'Nothing to show',
    'Feels empty',
    'None added yet',
    'Zero found',
    'Maybe one day',
    'From chrome:// and such...'
]

// Prepare modal dialog onclick handlers
$id('modal-close').onclick = (event) => toggleModal(event);
$id('modal-cancel').onclick = (event) => toggleModal(event);
$id('modal-confirm').onclick = (event) => toggleModal(event);
$id('modal-summarize').onclick = async event => await summarizeNotes(event);

// Render notebooks UI view
const initial = await db.notebooks.orderBy('dateModified').reverse().toArray();
await renderNotebooks(initial);

// Attach modal openers to notebook links
collOrder.forEach((name) => {
    $$('li a', $(`#collections details[name="${name}"] ul`)).forEach((link) => {
        link.setAttribute("data-target", "notebook-modal");
        link.addEventListener('click', anchorOnClick);
    });
});

// The anchor callback
function anchorOnClick(event) {
    event.preventDefault();
    const url = event.currentTarget.getAttribute('notebook');

    const modal = $id('notebook-modal');
    const title = $('h4', modal);
    const dateCreated = $id('date-created');
    const dateModified = $id('date-modified');

    // Access DB based on the link's notebook attribute
    db.notebooks
        .where('url')
        .equals(url)
        .first()
        .then(pulledNotebook => {
            console.log("Notebook pulled from DB:", pulledNotebook);

            title.textContent = pulledNotebook.name;
            dateCreated.innerHTML = `Created on ${isoToReadable(pulledNotebook.dateAdded)}`;
            dateModified.innerHTML = `Modified on ${isoToReadable(pulledNotebook.dateModified)}`;

            return db.notes
                .where('notebookUrl')
                .equals(url)
                .sortBy('id')      // low → high (chronological)
        }).then(pulledNotes => {
            console.log("Notes pulled from DB:", pulledNotes);

            // Remove existing textarea elements
            $$('.tf-wrap', modal).forEach(el => el.remove());

            pulledNotes.forEach(note => {
                const div = createEl('div', { classes: ['tf-wrap'] });
                const inpt = createEl('input', {
                    classes: ['tf-check'],
                    attrs: { type: "checkbox", textId: note.id }
                });
                const newTextarea = createEl('textarea');
                newTextarea.value = note.textOg;
                div.appendChild(newTextarea);
                div.appendChild(inpt);
                insertBeforeEl($('footer', modal), div);
            });

        }).catch(err => console.error('Generic error during modal preparation:', err));;

    // Pico CSS modal is now ready to be shown
    toggleModal(event);
}

// The summarizer callback
async function summarizeNotes(event) {
    const modal = $id('notebook-modal');
    const btn = event.currentTarget;
    const ogBtnText = btn.innerText;
    let summarizerInstance = undefined;
    let availableQuota = undefined;

    const checkedTextIds = [...$$('input[type=checkbox][textId]:checked', modal)]
        .map(cb => cb.getAttribute('textId'));

    console.log('Checked:', checkedTextIds);
    // We'll pull the notes from the UI since it's been rendered.

    // Ensure we have notes to summarize!
    if (checkedTextIds.length === 0) return;

    // But first, check the model...
    try {
        // summarizerInstance = cacheRetrieve(CACHE_NAME, CACHE_KEY);  // Not working, I don't know why
        summarizerInstance = await window.Summarizer.create(summarizerOptions);  // Creating new session, sadly
        console.log('Retrieved model instance: ', summarizerInstance);

    } catch (error) {
        console.error('Error creating summarizer instance:', error);
        if (error.stack) {
            console.error('Stack trace:', error.stack);
        }
        console.error('Error name:', error.name);
        console.error('Error message:', error.message);
        btn.innerText = '❌Failed❌';
        setTimeout(() => (btn.innerText = 'Re-check Settings'), 2000);
        setTimeout(() => (btn.innerText = ogBtnText), 4000);
        return;
    }

    $id('quota-status').hidden = false;
    let summarizedNotes = [];
    const newNotes = new Map();
    
    for (const noteId of checkedTextIds) {
        const textareaEl = getPrevSibling($(`input[textId='${noteId}']`, modal));
        const inputText = textareaEl.value; // Keep a copy

        const inputUsage = await summarizerInstance.measureInputUsage(inputText);

        availableQuota = summarizerInstance.inputQuota;
        $id('quota-status').innerHTML = `Available quota: ${availableQuota}.`;
        
        if (inputUsage > availableQuota) {
            // Limited Quota!
            // Inform & abort!
            btn.innerText = '❌Attention❌';
            setTimeout(() => (btn.innerText = 'Limited Quota!'), 2000);
            setTimeout(() => (btn.innerText = ogBtnText), 4000);

            if (summarizedNotes.length) {
                const abortCount = diffSorted(checkedTextIds, summarizedNotes).length;
                $id('quota-status').innerHTML = `Couldn't summarize the last ${abortCount} notes.`
                $id('quota-status').hidden = false;
            }

            return;
        }

        // Proceed to summarize
        const summarizerStream = summarizerInstance.summarizeStreaming(inputText);
        textareaEl.value = "";

        for await (const chunk of summarizerStream) {
            textareaEl.value += chunk;
        }

        summarizedNotes.push(noteId);
        newNotes.set(noteId, textareaEl.value);
        const res = await db.notes.update(noteId, { textOg: textareaEl.value });
        console.log("Note update returned: ", res);
    }

    // Finally, update the DB to reflect the UI
        // For now we write back to textOg
        // TODO: Add the missing logic & implement modifiedLvl

        // Not taking effect, update each note one by one
    // await db.transaction('rw', db.notes, async () => {
    //     const promises = [];
    //     newNotes.forEach((textOg, noteId) => {
    //         promises.push(db.notes.update(noteId, { textOg: }));
    //     });
    //     await Promise.all(promises);
    // });
}

async function renderNotebooks(notebooks) {
    $id('quota-status').innerHTML = '';
    $id('quota-status').hidden = true;
    const groups = notebooks.reduce((acc, nb) => {
        const key = nb.collectionName?.toLowerCase() || 'temporary'; // though, should not happen

        (acc[key] ??= []).push({ name: nb.name, url: nb.url });

        return acc; // Return the accumulator

    }, {}); // ← start with an empty object {}

    const container = $id('collections');

    // Display notebooks in order for each type of collection
    collOrder.forEach(name => {
        const details = $(`details[name="${name}"]`, container);
        if (!details) return; // guard

        console.log('Rendering collection:', name);

        const ul = $('ul', details);
        ul.innerHTML = ''; // clear previous entries

        const items = groups[name] ?? []; // fallback isn't strictly needed
        console.log(` - items found: ${items.length}`);

        if (items.length) {
            items.forEach(nb => {
                const li = createEl('li');
                const a = createEl('a', { attrs: { href: "#", notebook: nb.url } });
                a.innerHTML = nb.name;
                li.appendChild(a);
                ul.appendChild(li);
            });
        } else {
            const li = createEl('li');
            li.innerHTML = emptyMsg[collOrder.indexOf(name)] || 'No items'; // fallback
            ul.appendChild(li);
        }

        if (name === 'temporary') {
            details.hidden = !items.length;
            $id('first-hr').hidden = !items.length;
        }
    });
}
