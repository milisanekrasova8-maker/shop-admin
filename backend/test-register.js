async function registerAdmin() {
    try {
        const response = await fetch(
            'http://localhost:3000/api/auth/register',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: 'admin',
                    password: 'Admin12345!'
                })
            }
        );

        const data = await response.json();

        console.log('Статус:', response.status);
        console.log('Ответ сервера:', data);

    } catch (error) {
        console.log('Ошибка:', error.message);
    }
}

registerAdmin();
