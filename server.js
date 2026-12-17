require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2/promise");

const app = express();
const PORT =process.env.PORT || 5000;

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    console.error("Missing JWT_SECRET in .env file");
    process.exit(1);
}

// ===== MySQL connection =====
const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "finsmart",
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,      // dates come back as "YYYY-MM-DD" text
    decimalNumbers: true    // amounts come back as numbers
});

db.query("SELECT 1")
    .then(() => console.log("MySQL connected successfully"))
    .catch(error => {
        console.error("MySQL connection failed:", error.message);
        process.exit(1);
    });

app.use(cors());
app.use(express.json());

// Share ONLY the public folder
app.use(express.static(path.join(__dirname, "public")));

// Checks the login token
function auth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({ message: "Please log in" });
    }

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        res.status(401).json({ message: "Session expired. Please log in again" });
    }
}

app.get("/api", (req, res) => {
    res.json({ message: "FinSmart backend connected successfully" });
});

// =====================================================
// USERS
// =====================================================

app.post("/api/users/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Please provide name, email and password" });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters" });
        }

        const [existing] = await db.query(
            "SELECT id FROM users WHERE email = ?",
            [email.trim()]
        );

        if (existing.length > 0) {
            return res.status(409).json({ message: "An account with this email already exists" });
        }

        const hash = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            [name.trim(), email.trim(), hash]
        );

        res.status(201).json({
            message: "Account created successfully",
            user: { id: result.insertId, name: name.trim(), email: email.trim() }
        });
    } catch (error) {
        console.error("Error creating user:", error);
        res.status(500).json({ message: "Failed to create account" });
    }
});

app.post("/api/users/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Please enter email and password" });
        }

        const [rows] = await db.query(
            "SELECT * FROM users WHERE email = ?",
            [email.trim()]
        );

        const user = rows[0];

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { id: user.id, name: user.name, email: user.email },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            message: "Login successful",
            token,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error("Error logging in:", error);
        res.status(500).json({ message: "Login failed" });
    }
});

app.get("/api/users/count", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT COUNT(*) AS total FROM users");
        res.json({ totalUsers: rows[0].total });
    } catch (error) {
        console.error("Error counting users:", error);
        res.status(500).json({ message: "Failed to count users" });
    }
});

// =====================================================
// EXPENSES (private per user)
// =====================================================

const CATEGORIES = ["Food", "Transport", "Bills", "Shopping", "Other"];

app.get("/api/expenses", auth, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT id, name, amount, category,
                    DATE_FORMAT(expense_date, '%Y-%m-%d') AS date
             FROM expenses
             WHERE user_id = ?
             ORDER BY expense_date DESC, id DESC`,
            [req.user.id]
        );

        res.json(rows);
    } catch (error) {
        console.error("Error loading expenses:", error);
        res.status(500).json({ message: "Failed to load expenses" });
    }
});

app.post("/api/expenses", auth, async (req, res) => {
    try {
        const { name, amount, category, date } = req.body;

        const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date || "")
            ? date
            : new Date().toISOString().slice(0, 10);

        if (
            !name ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0 ||
            !CATEGORIES.includes(category)
        ) {
            return res.status(400).json({ message: "Invalid expense data" });
        }

        const [result] = await db.query(
            `INSERT INTO expenses (user_id, name, amount, category, expense_date)
             VALUES (?, ?, ?, ?, ?)`,
            [req.user.id, String(name).trim(), Number(amount), category, validDate]
        );

        res.status(201).json({
            message: "Expense added successfully",
            expense: {
                id: result.insertId,
                name: String(name).trim(),
                amount: Number(amount),
                category,
                date: validDate
            }
        });
    } catch (error) {
        console.error("Error saving expense:", error);
        res.status(500).json({ message: "Failed to save expense" });
    }
});

app.delete("/api/expenses/:id", auth, async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM expenses WHERE id = ? AND user_id = ?",
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Expense not found" });
        }

        res.json({ message: "Expense deleted successfully" });
    } catch (error) {
        console.error("Error deleting expense:", error);
        res.status(500).json({ message: "Failed to delete expense" });
    }
});

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
    console.log(`FinSmart website running on port ${PORT}`);
});