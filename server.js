const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

app.use(express.static(__dirname));

app.get("/api", (req, res) => {
    res.json({
        message: "FinSmart backend connected successfully"
    });
});
// ===== Expenses API =====

const expensesFile = path.join(__dirname, "expenses.json");
// ===== Users API =====

const usersFile = path.join(__dirname, "users.json");

// Create users.json if it doesn't exist
if (!fs.existsSync(usersFile)) {
    fs.writeFileSync(usersFile, "[]");
}

// Create a new user
app.post("/api/users/register", (req, res) => {
    try {
        const users = JSON.parse(
            fs.readFileSync(usersFile, "utf8")
        );

        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please provide name, email and password"
            });
        }

        const existingUser = users.find(
            user => user.email.toLowerCase() === email.toLowerCase()
        );

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists"
            });
        }

        const newUser = {
            id: Date.now().toString(),
            name: name,
            email: email,
            password: password
        };

        users.push(newUser);

        fs.writeFileSync(
            usersFile,
            JSON.stringify(users, null, 2)
        );

        res.status(201).json({
            message: "Account created successfully",
            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email
            }
        });

    } catch (error) {
        console.error("Error creating user:", error);

        res.status(500).json({
            message: "Failed to create account"
        });
    }
});

// Login user
app.post("/api/users/login", (req, res) => {
    try {
        const users = JSON.parse(
            fs.readFileSync(usersFile, "utf8")
        );

        const { email, password } = req.body;

        const user = users.find(
            user =>
                user.email.toLowerCase() === email.toLowerCase() &&
                user.password === password
        );

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        res.json({
            message: "Login successful",
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Error logging in:", error);

        res.status(500).json({
            message: "Login failed"
        });
    }
});

// Get all registered users
app.get("/api/users", (req, res) => {
    try {
        const users = JSON.parse(
            fs.readFileSync(usersFile, "utf8")
        );

        const safeUsers = users.map(user => ({
            id: user.id,
            name: user.name,
            email: user.email
        }));

        res.json(safeUsers);

    } catch (error) {
        console.error("Error loading users:", error);

        res.status(500).json({
            message: "Failed to load users"
        });
    }
});

// Get total number of registered users
app.get("/api/users/count", (req, res) => {
    try {
        const users = JSON.parse(
            fs.readFileSync(usersFile, "utf8")
        );

        res.json({
            totalUsers: users.length
        });

    } catch (error) {
        console.error("Error counting users:", error);

        res.status(500).json({
            message: "Failed to count users"
        });
    }
});

// Get all expenses
app.get("/api/expenses", (req, res) => {
    try {
        if (!fs.existsSync(expensesFile)) {
            fs.writeFileSync(expensesFile, "[]");
        }

        const expenses = JSON.parse(
            fs.readFileSync(expensesFile, "utf8")
        );

        res.json(expenses);
    } catch (error) {
        console.error("Error reading expenses:", error);
        res.status(500).json({
            message: "Failed to load expenses"
        });
    }
});

// Add a new expense
app.post("/api/expenses", (req, res) => {
    try {
        if (!fs.existsSync(expensesFile)) {
            fs.writeFileSync(expensesFile, "[]");
        }

        const expenses = JSON.parse(
            fs.readFileSync(expensesFile, "utf8")
        );

        const { name, amount, category } = req.body;

        if (
            !name ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0 ||
            !category
        ) {
            return res.status(400).json({
                message: "Invalid expense data"
            });
        }

        const newExpense = {
            id: Date.now().toString(),
            name: name,
            amount: Number(amount),
            category: category
        };

        expenses.push(newExpense);

        fs.writeFileSync(
            expensesFile,
            JSON.stringify(expenses, null, 2)
        );

        res.status(201).json({
            message: "Expense added successfully",
            expense: newExpense
        });

    } catch (error) {
        console.error("Error saving expense:", error);

        res.status(500).json({
            message: "Failed to save expense"
        });
    }
});
// Delete an expense
app.delete("/api/expenses/:id", (req, res) => {
    try {
        if (!fs.existsSync(expensesFile)) {
            return res.status(404).json({
                message: "No expenses found"
            });
        }

        const expenses = JSON.parse(
            fs.readFileSync(expensesFile, "utf8")
        );

        const expenseId = req.params.id;

        const updatedExpenses = expenses.filter(
            expense => expense.id !== expenseId
        );

        if (updatedExpenses.length === expenses.length) {
            return res.status(404).json({
                message: "Expense not found"
            });
        }

        fs.writeFileSync(
            expensesFile,
            JSON.stringify(updatedExpenses, null, 2)
        );

        res.json({
            message: "Expense deleted successfully"
        });

    } catch (error) {
        console.error("Error deleting expense:", error);

        res.status(500).json({
            message: "Failed to delete expense"
        });
    }
});
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
    console.log(`FinSmart website running at http://localhost:${PORT}`);
});