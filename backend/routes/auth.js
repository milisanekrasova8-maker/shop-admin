const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const pool = require('../db');

const router = express.Router();

// Получение CSRF-токена
router.get('/csrf', (req, res) => {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    }

    res.json({
        csrfToken: req.session.csrfToken
    });
});

// Вход администратора
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                message: 'Введите логин и пароль'
            });
        }

        const result = await pool.query(
            'SELECT id, username, password_hash FROM users WHERE username = $1',
            [username]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: 'Неверный логин или пароль'
            });
        }

        const user = result.rows[0];

        const passwordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                message: 'Неверный логин или пароль'
            });
        }

        req.session.regenerate((error) => {
            if (error) {
                return res.status(500).json({
                    message: 'Ошибка создания сессии'
                });
            }

            req.session.userId = user.id;
            req.session.username = user.username;
            req.session.csrfToken = crypto.randomBytes(32).toString('hex');

            req.session.save((saveError) => {
                if (saveError) {
                    return res.status(500).json({
                        message: 'Ошибка сохранения сессии'
                    });
                }

                res.json({
                    message: 'Вход выполнен успешно',
                    user: {
                        id: user.id,
                        username: user.username
                    },
                    csrfToken: req.session.csrfToken
                });
            });
        });

    } catch (error) {
        console.error('Ошибка входа:', error.message);

        res.status(500).json({
            message: 'Ошибка сервера'
        });
    }
});

// Проверка авторизации
router.get('/me', (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({
            message: 'Необходимо войти в аккаунт'
        });
    }

    res.json({
        authenticated: true,
        user: {
            id: req.session.userId,
            username: req.session.username
        }
    });
});

// Выход администратора
router.post('/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: 'Ошибка выхода'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            message: 'Выход выполнен успешно'
        });
    });
});

module.exports = router;
