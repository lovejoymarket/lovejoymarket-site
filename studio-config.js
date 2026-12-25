// Public /exec URL only, after owner authorization. Blank keeps email fallback.
// Set only in a separate preview. Public checkout stays off until approved.
const depositPreview = '';
const studioEndpoint = depositPreview || 'https://script.google.com/macros/s/AKfycbxw0LqHTdVt9vE5RER4gVfmqluOo1ihnFrVqt5DaA6mMbqM5ZrtRmGToyXIqWazotm0/exec';
const depositLive = false;
const depositEndpoint = depositPreview || (depositLive ? studioEndpoint : '');
