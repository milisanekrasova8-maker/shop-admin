const pool = require('./db');
const bcrypt = require('bcrypt');
const readline = require('readline/promises');

async function resetAdmin() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    try {
        const password = await rl.question('Введите новый пароль: ');

        if (password.length < 8) {
            console.log('Пароль должен содержать минимум 8 символов.');
            return;
        }

        const hash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            'UPDATE users SET password_hash = $1 WHERE username = $2',
            [hash, 'admin']
        );

        if (result.rowCount === 0) {
            console.log('Пользователь admin не найден!');
        } else {
            console.log('Пароль администратора успешно изменён!');
        }
    } catch (error) {
        console.error(error.message);
    } finally {
        rl.close();
        await pool.end();
    }
}

resetAdmin();
