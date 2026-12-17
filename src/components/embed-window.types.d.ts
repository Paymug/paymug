declare global {
  interface Window {
    /** Set by `/embed.js`. */
    Paymug?: { scan(): void };
  }
}

export {};
