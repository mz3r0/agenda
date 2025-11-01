import { $id, createEl, getSummarizer, applyToAll } from '../js/util.js';

const progress = createEl('progress', {
    attrs: { id: 'progress-1', value: '0', max: '100' }
});

$id('check-availability').onclick = () => {
    getSummarizer();
};

$id('to-main-panel-button').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const tabId = tab.id;
    const { sidepanelPath } = await chrome.storage.sync.get('sidepanelPath');
    await applyToAll(sidepanelPath);
    // await applyToAll('sidepanels/main.html');
});

