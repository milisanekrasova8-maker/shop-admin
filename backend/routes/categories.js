const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);

// Получить все категории
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM categories ORDER BY id DESC'
        );

        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Ошибка получения категорий' });
    }
});

// Получить одну категорию
router.get('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM categories WHERE id = $1',
            [req.params.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Категория не найдена' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Ошибка получения категории' });
    }
});

// Добавить категорию
router.post('/', upload.single('image'), async (req, res) => {
    try {
        const { name } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Введите название категории' });
        }

        const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

        const result = await pool.query(
            `INSERT INTO categories (name, image_path)
             VALUES ($1, $2)
             RETURNING *`,
            [name.trim(), imagePath]
        );

        res.status(201).json({
            message: 'Категория добавлена',
            category: result.rows[0]
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ message: 'Такая категория уже существует' });
        }

        res.status(500).json({ message: 'Ошибка добавления категории' });
    }
});

// Изменить категорию
router.put('/:id', upload.single('image'), async (req, res) => {
    try {
        const { name } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Введите название категории' });
        }

        const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

        const result = await pool.query(
            `UPDATE categories
             SET name = $1,
                 image_path = COALESCE($2, image_path)
             WHERE id = $3
             RETURNING *`,
            [name.trim(), imagePath, req.params.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Категория не найдена' });
        }

        res.json({
            message: 'Категория обновлена',
            category: result.rows[0]
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ message: 'Такая категория уже существует' });
        }

        res.status(500).json({ message: 'Ошибка обновления категории' });
    }
});

// Удалить категорию
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM categories WHERE id = $1 RETURNING id',
            [req.params.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Категория не найдена' });
        }

        res.json({ message: 'Категория удалена' });
    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({
                message: 'Нельзя удалить категорию, пока в ней есть товары'
            });
        }

        res.status(500).json({ message: 'Ошибка удаления категории' });
    }
});

module.exports = router;
