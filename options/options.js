import { $, $$, $id, toggleClass, getSummarizer } from '../js/util.js';

const sectionMap = new Map([
    ['data', $id('data-section')],
    ['extension', $id('extension-section')],
    ['requirements', $id('requirements-section')]
]);

activateSection('data');

function activateSection(key) {
    $$('#settings-nav button').forEach(btn => {
        toggleClass(btn, 'outline', btn.dataset.key !== key);
    });

    sectionMap.forEach((section, mapKey) => {
        if (mapKey === key) {
            section.removeAttribute('hidden');
        } else {
            section.setAttribute('hidden', '');
        }

        // sectionMap.forEach((section, mapKey) => {
        //     section.classList.toggle('hidden', mapKey !== key);
        // });
    });
}

$id('settings-nav').addEventListener('click', e => {
    const btn = e.target.closest('button[data-key]');

    if (!btn) return; // click outside a button – ignore

    activateSection(btn.dataset.key);
});

$('#check-availability').onclick = () => {
    getSummarizer();
};

