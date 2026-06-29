export const expected_player_id_length = 1 + 2 + 2 + 7;

/**
 * @returns {string} A new player id (without the preceding 'p')
 */
export function Create_Player_Id() {
    const year_digit = new Date().getFullYear().toString().split('').pop(); // 1
    const month_pair = (new Date().getMonth() + 1).toString().padStart(2, '0'); // 2
    const date_pair = new Date().getDate().toString().padStart(2, '0'); // 2
    const random_str = Math.floor(Math.random() * 8999999 + 1000000).toString(); // 7
    const id = [month_pair, year_digit, random_str, date_pair].join('');
    if (id.length !== expected_player_id_length) {
        throw new Error(`Generated player id has invalid length: ${id.length} (expected ${1+2+2+7})`);
    }
    return id;
}
