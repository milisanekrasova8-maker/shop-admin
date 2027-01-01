const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);

// Получить товары с поиском и фильтрацией
router.get('/', async (req, res) => {
    try {
        const {
            search,
            category,
            price_from,
            price_to
        } = req.query;

        let query = `
            SELECT p.*, c.name AS category_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE 1=1
        `;

        const values = [];

        if (search) {
            values.push(`%${search}%`);
            query += ` AND p.name ILIKE $${values.length}`;
        }

        if (category) {
            values.push(category);
            query += ` AND p.category_id = $${values.length}`;
        }

        if (price_from !== undefined && price_from !== '') {
            const price = Number(price_from);

            if (!Number.isFinite(price) || price < 0) {
                return res.status(400).json({ message: 'Некорректная минимальная цена' });
            }

            values.push(price);
            query += ` AND p.price >= $${values.length}`;
        }

        if (price_to !== undefined && price_to !== '') {
            const price = Number(price_to);

            if (!Number.isFinite(price) || price < 0) {
                return res.status(400).json({ message: 'Некорректная максимальная цена' });
            }

            values.push(price);
            query += ` AND p.price <= $${values.length}`;
        }

        query += ' ORDER BY p.id DESC';

        const result = await pool.query(query, values);

        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Ошибка получения товаров' });
    }
});

// Получить один товар
router.get('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT p.*, c.name AS category_name
             FROM products p
             LEFT JOIN categories c ON p.category_id = c.id
             WHERE p.id = $1`,
            [req.params.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Товар не найден' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Ошибка получения товара' });
    }
});

// Добавить товар
router.post('/', upload.single('image'), async (req, res) => {
    try {
        const { name, description, price, category_id } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Введите название товара' });
        }

        const numericPrice = Number(price);

        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
            return res.status(400).json({ message: 'Укажите корректную цену' });
        }

        let categoryId = null;

        if (category_id) {
            categoryId = Number(category_id);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                return res.status(400).json({ message: 'Некорректная категория' });
            }

            const categoryExists = await pool.query(
                'SELECT id FROM categories WHERE id = $1',
                [categoryId]
            );

            if (!categoryExists.rows.length) {
                return res.status(400).json({ message: 'Категория не найдена' });
            }
        }

        const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

        const result = await pool.query(
            `INSERT INTO products
             (name, description, price, category_id, image_path)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [
                name.trim(),
                description || '',
                numericPrice,
                categoryId,
                imagePath
            ]
        );

        res.status(201).json({
            message: 'Товар добавлен',
            product: result.rows[0]
        });
    } catch (error) {
        res.status(500).json({ message: 'Ошибка добавления товара' });
    }
});

// Изменить товар
router.put('/:id', upload.single('image'), async (req, res) => {
    try {
        const { name, description, price, category_id } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Введите название товара' });
        }

        const numericPrice = Number(price);

        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
            return res.status(400).json({ message: 'Укажите корректную цену' });
        }

        let categoryId = null;

        if (category_id) {
            categoryId = Number(category_id);

            if (!Number.isInteger(categoryId) || categoryId <= 0) {
                return res.status(400).json({ message: 'Некорректная категория' });
            }

            const categoryExists = await pool.query(
                'SELECT id FROM categories WHERE id = $1',
                [categoryId]
            );

            if (!categoryExists.rows.length) {
                return res.status(400).json({ message: 'Категория не найдена' });
            }
        }

        const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

        const result = await pool.query(
            `UPDATE products
             SET name = $1,
                 description = $2,
                 price = $3,
                 category_id = $4,
                 image_path = COALESCE($5, image_path)
             WHERE id = $6
             RETURNING *`,
            [
                name.trim(),
                description || '',
                numericPrice,
                categoryId,
                imagePath,
                req.params.id
            ]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Товар не найден' });
        }

        res.json({
            message: 'Товар обновлён',
            product: result.rows[0]
        });
    } catch (error) {
        res.status(500).json({ message: 'Ошибка обновления товара' });
    }
});

// Удалить товар
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM products WHERE id = $1 RETURNING id',
            [req.params.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ message: 'Товар не найден' });
        }

        res.json({ message: 'Товар удалён' });
    } catch (error) {
        res.status(500).json({ message: 'Ошибка удаления товара' });
    }
});

module.exports = router;
