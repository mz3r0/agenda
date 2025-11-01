export const CACHE_NAME = 'summarizer-cache';
export const CACHE_KEY = 'cached-summarizer';

export const summarizerOptions = {
    sharedContext: "This is a saved passage from a web article.",
    type: "key-points",
    format: "plain-text",
    length: "short",
    expectedInputLanguages: ["en"],
    outputLanguage: "en"
};