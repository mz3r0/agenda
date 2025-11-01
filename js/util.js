import { CACHE_NAME, CACHE_KEY, summarizerOptions } from './const.js';

export const now = () => new Date().toISOString();

// Work with strings or dates
export const isoToReadable = s =>
    new Date(s).toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    })

export const cbFail = (err) => {
    console.error('Error:', err);
    return;
}

export const cbSucess = (value) => {
    console.log('Success:', value);
}

export const $ = function (selector, root = document) {
    return root.querySelector(selector);
}

export const $$ = function (selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
}

export const $id = (id) => document.getElementById(id);

export const addClass = (el, ...classNames) => {
    el.classList.add(...classNames);
};

export const removeClass = (el, ...classNames) => {
    el.classList.remove(...classNames);
};

export const toggleClass = (el, className, force) => {
    if (typeof force === 'boolean') {
        el.classList.toggle(className, force);
    } else {
        el.classList.toggle(className);
    }
};

export const setStyles = (el, styles) => {
    Object.assign(el.style, styles);
};

export const once = function (target, type, handler, options) {
    const wrapper = function (event) {
        handler.call(this, event);
        target.removeEventListener(type, wrapper, options);
    };
    target.addEventListener(type, wrapper, options);
}

export const delegate = function (container, selector, type, handler) {
    container.addEventListener(type, function (event) {
        const target = event.target.closest(selector);
        if (target && container.contains(target)) {
            handler.call(target, event);
        }
    });
}

export const createEl = function (tag, options = {}) {
    const el = document.createElement(tag);

    // attributes
    if (options.attrs) {
        Object.entries(options.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    }

    // classes
    if (options.classes) {
        el.classList.add(...options.classes);
    }

    // children (strings become text nodes)
    if (options.children) {
        options.children.forEach(child => {
            if (typeof child === 'string') {
                el.appendChild(document.createTextNode(child));
            } else {
                el.appendChild(child);
            }
        });
    }

    return el;
}

export const insertAfter = function (selector, newEl) {
    const ref = document.querySelector(selector);
    if (!ref) return;
    ref.parentNode.insertBefore(newEl, ref.nextSibling);
}

export const insertBefore = function (selector, newEl) {
    const ref = document.querySelector(selector);
    if (!ref) return;
    ref.parentNode?.insertBefore(newEl, ref);
}

export const insertBeforeEl = function (ref, newEl) {
    if (!ref) return;
    ref.parentNode?.insertBefore(newEl, ref);
}

export const appendTo = function (parentSelector, newEl) {
    const parent = document.querySelector(parentSelector);
    if (!parent) return;
    parent.appendChild(newEl);
}

export const getPrevSibling = el => el?.previousElementSibling ?? null;

export const getNextSibling = el => el?.nextElementSibling ?? null;

export const noop = () => { };

// Used only in welcome.js & options.js
export const applyToAll = async function (path) {
    await chrome.sidePanel.setOptions({ path });
    const tabs = await chrome.tabs.query({});

    for (const t of tabs) {
        // open only if the panel is already visible in that tab
        const { open } = await chrome.sidePanel.getOptions({ tabId: t.id });
        if (open) chrome.sidePanel.open({ tabId: t.id });
    }
}

// Cache API related
// ------------------------------------

const modifyCacheRequest = key => new Request(`https://local.cache/${encodeURIComponent(key)}`);

export const cacheRemove = async function (name, key) {
    const c = await caches.open(name);
    return await c.delete(modifyCacheRequest(key)); // returns true if the entry existed
};

export const cachePurge = async function (name) {
    await caches.delete(name); // removes the whole cache storage
};

export const cacheStore = async function (obj, name, key) {
    const resp = new Response(JSON.stringify(obj));
    const c = await caches.open(name);
    await c.put(modifyCacheRequest(key), resp);
};

export const cacheRetrieve = async function (name, key) {
    const c = await caches.open(name);
    const r = await c.match(modifyCacheRequest(key));
    if (!r) throw new Error('Cache retrieval error');
    const obj = await r.json();
    console.log('Retrieved from cache:', obj);
    return obj;
};


// End
// ------------------------------------

// Used only in welcome.html & options.html
// Best to set the result as: window.aSummarizer
export const getSummarizer = async function () {
    console.log("Checking summarizer availability...");
    $id('check-availability').disabled = true;

    const availability = await Summarizer.availability(summarizerOptions);
    console.log('availability: ', availability);
    const modelStatusEl = $("#model-status");

    if (availability !== "unavailable" && availability !== "available") {
        console.log("Model is downloadable or downloading");

        const progress = createEl('progress', { attrs: { value: "0", max: "100" } });
        insertAfter('#model-status', progress);

        // Running as a module, this window is different from the one in the import location
        const summarizerInstance = await window.Summarizer.create(summarizerOptions);

        summarizerInstance.addEventListener("downloadprogress", (e) => {
            const percent = Math.round(e.loaded * 100);
            progressBar.value = percent;               // update the bar
            console.log(`Downloaded ${percent}%`);     // optional log
            if (percent >= 100) {
                progress.remove();                     // remove the bar when done
            }
        });;

        console.log("Summarizer instance created:", summarizerInstance);
        cacheStore(summarizerInstance, CACHE_NAME, CACHE_KEY);
        $id('to-main-panel-button').disabled = false;
        $id('check-availability').disabled = false;
        chrome.storage.sync.set({ sidepanelPath: 'sidepanels/main.html' });
    }

    if (availability === "available") {
        const summarizerInstance = await window.Summarizer.create(summarizerOptions);
        cacheStore(summarizerInstance, CACHE_NAME, CACHE_KEY);
        $id('to-main-panel-button').disabled = false;
        $id('check-availability').disabled = false;
        chrome.storage.sync.set({ sidepanelPath: 'sidepanels/main.html' });
    }

    modelStatusEl.textContent = availability
}

export const diffSorted = function (full, subset) {
    const res = []
    let i = 0,
        j = 0
    while (i < full.length) {
        if (j >= subset.length || full[i] < subset[j]) {
            res.push(full[i++])
        } else if (full[i] === subset[j]) {
            i++; j++
        } else {
            // subset element not in full – just advance subset
            j++
        }
    }
    return res
}


// // Used only in welcome.js & options.js
// export const applyToAll = async function(path) {
//     const tabs = await chrome.tabs.query({});
//     for (const t of tabs) {
//         await chrome.sidePanel.setOptions({
//             tabId: t.id,
//             path,
//             enabled: true
//         });

//         // open only if the panel is already visible in that tab
//         const { open } = await chrome.sidePanel.getOptions({ tabId: t.id });
//         if (open) chrome.sidePanel.open({ tabId: t.id });

//         // Bonus: This will open the panel in all the pages on the current window.
//         // chrome.sidePanel.open({ windowId: tab.windowId });
//     }
// }
