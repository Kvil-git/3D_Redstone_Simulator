/*
 * Player ID generator
 *
 * Creates a unique player identifier from date components and a random string.
 */

// CONSTANTS

const EXPECTED_PLAYER_ID_LENGTH = 1 + 2 + 2 + 7;

// PUBLIC API

/**
 * Generate a new player id (without the preceding 'p').
 * @returns {string} A new player id.
 */
export function Create_Player_Id() {
    const year_digit  = new Date().getFullYear().toString().split('').pop();
    const month_pair  = (new Date().getMonth() + 1).toString().padStart(2, '0');
    const date_pair   = new Date().getDate().toString().padStart(2, '0');
    const random_str  = Math.floor(Math.random() * 8999999 + 1000000).toString();
    const id          = [month_pair, year_digit, random_str, date_pair].join('');

    if (id.length !== EXPECTED_PLAYER_ID_LENGTH) {
        throw new Error(
            `Generated player id has invalid length: ${id.length} `
            + `(expected ${EXPECTED_PLAYER_ID_LENGTH})`,
        );
    }

    return id;
}
