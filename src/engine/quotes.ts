import quotes from '../../content/quotes.json';

/** Täglich wechselnder Motivationsspruch (eigene Coach-Sätze der App, Nick 24.12.). */
export const quoteOfDay = (d = new Date()) => quotes.quotes[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % quotes.quotes.length];
