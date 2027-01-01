const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const path = require('path');

const pool = require('./db');
const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const productRoutes = require('./routes/products');
const csrfProtection = require('./middleware/csrf');

require('dotenv').config();

const app = express();
const PORT = 3000;

app.use(helmet());

app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(
    path.join(__dirname, 'uploads')
));

app.use(express.static(path.join(__dirname, '../frontend')));

app.use(session({
    store: new PgSession({
        pool,
        createTableIfMissing: true
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 8 * 60 * 60 * 1000
    }
}));

app.use('/api', csrfProtection);

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.json({
            status: 'OK',
            database: 'Connected'
        });
    } catch (error) {
        res.status(500).json({
            status: 'Error',
            message: 'Ошибка подключения к базе данных'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
});
