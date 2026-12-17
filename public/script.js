// =====================================================
// FINSMART - script.js
// =====================================================

// Older versions stored expenses in the browser; no longer used
localStorage.removeItem("finSmartExpenses");

let transactions = [];

let monthlyIncome = Number(
  localStorage.getItem("finSmartIncome")
) || 25000;

let plannedSavings = Number(
  localStorage.getItem("finSmartSavings")
) || 8000;

const money = amount =>
  "₹" + amount.toLocaleString("en-IN");


// =====================================================
// HELPERS
// =====================================================

// Sends the login token with every request
async function authFetch(url, options = {}) {
  const token = localStorage.getItem("finSmartToken");

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      Authorization: "Bearer " + token
    }
  });

  if (response.status === 401) {
    localStorage.removeItem("finSmartToken");
    localStorage.removeItem("finSmartUser");
    alert("Your session expired. Please log in again.");
    location.reload();
    throw new Error("Unauthorized");
  }

  return response;
}

// Puts today's date (local time) in the expense date box
function setTodayDate() {
  const dateInput = document.getElementById("expenseDate");

  if (dateInput) {
    dateInput.value = new Date(
      Date.now() - new Date().getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);
  }
}

// Loads this user's expenses from the server
async function loadExpenses() {
  try {
    const response = await authFetch("/api/expenses");

    if (!response.ok) {
      throw new Error("HTTP error: " + response.status);
    }

    transactions = await response.json();

    renderTransactions();
    updateSummary();
    updateCharts();
  } catch (error) {
    console.error("Could not load expenses:", error);
  }
}


// =====================================================
// EXPENSE LIST
// =====================================================

function renderTransactions() {
  const list = document.getElementById("transactionList");
  list.innerHTML = "";

  if (transactions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No expenses yet. Click + Add Expense to start.";
    list.appendChild(empty);
    return;
  }

  transactions.forEach(item => {
    const row = document.createElement("div");
    row.className = "transaction";

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = item.name;

    const info = document.createElement("p");
    info.textContent = item.category;

    const dateText = document.createElement("small");
    dateText.textContent = item.date || "";

    details.append(name, info, dateText);

    const amount = document.createElement("span");
    amount.className = "amount";
    amount.textContent = money(item.amount);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";
    deleteButton.className = "delete-button";

    deleteButton.addEventListener("click", async function () {
      if (!confirm(`Delete "${item.name}" expense?`)) return;

      try {
        const response = await authFetch(
          `/api/expenses/${item.id}`,
          { method: "DELETE" }
        );

        if (!response.ok) {
          throw new Error("HTTP error: " + response.status);
        }

        transactions = transactions.filter(t => t.id !== item.id);

        renderTransactions();
        updateSummary();
        updateCharts();
      } catch (error) {
        console.error("Error deleting expense:", error);
        alert("Could not delete expense.");
      }
    });

    row.append(details, amount, deleteButton);
    list.appendChild(row);
  });
}


// =====================================================
// SUMMARY CARDS
// =====================================================

function updateSummary() {
  const totalExpenses = transactions.reduce(
    (sum, item) => sum + item.amount, 0
  );

  document.getElementById("income").textContent =
    money(monthlyIncome);

  document.getElementById("totalExpense").textContent =
    money(totalExpenses);

  document.getElementById("totalSavings").textContent =
    money(plannedSavings);

  document.getElementById("remaining").textContent =
    money(monthlyIncome - totalExpenses - plannedSavings);
}


// =====================================================
// CHARTS
// =====================================================

const budgetChart = new Chart(
  document.getElementById("budgetChart"),
  {
    type: "bar",
    data: {
      labels: ["Monthly Budget"],
      datasets: [
        {
          label: "Income",
          data: [monthlyIncome],
          backgroundColor: "#149b79",
          borderRadius: 8
        },
        {
          label: "Expenses",
          data: [0],
          backgroundColor: "#f0a35b",
          borderRadius: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { position: "bottom" }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: value => "₹" + value.toLocaleString("en-IN")
          }
        }
      }
    }
  }
);

const categoryChart = new Chart(
  document.getElementById("categoryChart"),
  {
    type: "doughnut",
    data: {
      labels: ["Food", "Transport", "Bills", "Shopping", "Other"],
      datasets: [{
        data: [0, 0, 0, 0, 0],
        backgroundColor: [
          "#149b79", "#6a91ed", "#f0a35b",
          "#a78bfa", "#ef7890"
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "bottom" }
      }
    }
  }
);

function updateCharts() {
  const categories = ["Food", "Transport", "Bills", "Shopping", "Other"];

  categoryChart.data.datasets[0].data = categories.map(category =>
    transactions
      .filter(item => item.category === category)
      .reduce((sum, item) => sum + item.amount, 0)
  );

  categoryChart.update();

  budgetChart.data.datasets[0].data = [monthlyIncome];
  budgetChart.data.datasets[1].data = [
    transactions.reduce((sum, item) => sum + item.amount, 0)
  ];

  budgetChart.update();
}


// =====================================================
// ADD EXPENSE
// =====================================================

document.getElementById("addButton").addEventListener("click", () => {
  const form = document.getElementById("expenseForm");
  form.hidden = !form.hidden;
});

document.getElementById("expenseForm").addEventListener("submit", async event => {
  event.preventDefault();

  const name = document.getElementById("expenseName").value.trim();
  const amount = Number(document.getElementById("expenseAmount").value);
  const category = document.getElementById("expenseCategory").value;
  const date = document.getElementById("expenseDate").value;

  if (!name || !Number.isFinite(amount) || amount <= 0 || !date) {
    alert("Please enter a valid expense, amount and date.");
    return;
  }

  try {
    const response = await authFetch("/api/expenses", {
      method: "POST",
      body: JSON.stringify({ name, amount, category, date })
    });

    if (!response.ok) {
      throw new Error("HTTP error: " + response.status);
    }

    await loadExpenses();

    event.target.reset();
    setTodayDate();
    event.target.hidden = true;
  } catch (error) {
    console.error("Error adding expense:", error);
    alert("Could not save expense.");
  }
});

setTodayDate();


// =====================================================
// MONTHLY BUDGET FORM
// =====================================================

document.getElementById("monthlyIncomeInput").value = monthlyIncome;
document.getElementById("savingsInput").value = plannedSavings;

document.getElementById("budgetForm").addEventListener("submit", function (event) {
  event.preventDefault();

  const incomeValue = Number(
    document.getElementById("monthlyIncomeInput").value
  );

  const savingsValue = Number(
    document.getElementById("savingsInput").value
  );

  if (
    !Number.isFinite(incomeValue) ||
    !Number.isFinite(savingsValue) ||
    incomeValue <= 0 ||
    savingsValue < 0 ||
    savingsValue > incomeValue
  ) {
    alert("Enter a valid income and savings target not exceeding income.");
    return;
  }

  monthlyIncome = incomeValue;
  plannedSavings = savingsValue;

  localStorage.setItem("finSmartIncome", monthlyIncome);
  localStorage.setItem("finSmartSavings", plannedSavings);

  updateSummary();
  updateCharts();

  alert("Monthly budget saved successfully!");
});

// Show the starting (empty) state right away
renderTransactions();
updateSummary();
updateCharts();


// =====================================================
// CUSTOM SAVINGS GOALS (still saved in the browser)
// =====================================================

const goalForm = document.getElementById("goalForm");
const customGoalsList = document.getElementById("customGoalsList");

let savingsGoals = JSON.parse(
  localStorage.getItem("finSmartGoals") || "[]"
);

function saveGoals() {
  localStorage.setItem(
    "finSmartGoals",
    JSON.stringify(savingsGoals)
  );
}

function displayGoals() {
  if (!customGoalsList) return;

  customGoalsList.replaceChildren();

  savingsGoals.forEach(function (goal) {
    const card = document.createElement("div");
    card.className = "goal-card";

    const title = document.createElement("h3");
    title.textContent = goal.name;

    const amount = document.createElement("p");
    amount.textContent =
      `Saved ₹${goal.saved.toLocaleString("en-IN")} of ₹${goal.target.toLocaleString("en-IN")}`;

    const date = document.createElement("p");
    date.textContent = "Target date: " + goal.date;

    const percentage = Math.round(
      (goal.saved / goal.target) * 100
    );

    const progressText = document.createElement("p");
    progressText.textContent = percentage + "% completed";

    const progress = document.createElement("progress");
    progress.max = 100;
    progress.value = percentage;
    progress.style.width = "100%";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "🗑️ Delete Goal";

    deleteButton.addEventListener("click", function () {
      savingsGoals = savingsGoals.filter(
        item => item.id !== goal.id
      );

      saveGoals();
      displayGoals();
    });

    card.append(
      title,
      amount,
      date,
      progressText,
      progress,
      deleteButton
    );

    customGoalsList.appendChild(card);
  });
}

if (goalForm && customGoalsList) {
  goalForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const name = document.getElementById("goalName").value.trim();
    const target = Number(document.getElementById("targetAmount").value);
    const saved = Number(document.getElementById("savedAmount").value);
    const date = document.getElementById("targetDate").value;

    if (
      !name ||
      !Number.isFinite(target) ||
      !Number.isFinite(saved) ||
      target <= 0 ||
      saved < 0 ||
      saved > target ||
      !date
    ) {
      alert("Please enter valid goal details.");
      return;
    }

    savingsGoals.push({
      id: Date.now().toString() + Math.random().toString(16).slice(2),
      name: name,
      target: target,
      saved: saved,
      date: date
    });

    saveGoals();
    displayGoals();

    goalForm.reset();
    document.getElementById("savedAmount").value = 0;
  });

  displayGoals();
}


// =====================================================
// FEEDBACK (still saved in the browser)
// =====================================================

const feedbackButton = document.getElementById("submitFeedbackBtn");

if (feedbackButton) {
  feedbackButton.addEventListener("click", function () {
    const type = document.getElementById("feedbackType").value;
    const rating = document.getElementById("feedbackRating").value;
    const message = document.getElementById("feedbackMessage").value.trim();
    const status = document.getElementById("feedbackStatus");

    if (message === "") {
      status.textContent = "Please enter your feedback.";
      return;
    }

    const feedback = {
      type: type,
      rating: Number(rating),
      message: message,
      date: new Date().toLocaleString()
    };

    let feedbackList = [];

    try {
      feedbackList = JSON.parse(
        localStorage.getItem("finSmartFeedback") || "[]"
      );

      if (!Array.isArray(feedbackList)) {
        feedbackList = [];
      }
    } catch (error) {
      feedbackList = [];
    }

    feedbackList.push(feedback);

    localStorage.setItem(
      "finSmartFeedback",
      JSON.stringify(feedbackList)
    );

    status.textContent = "Thank you! Your feedback has been saved ❤️";
    document.getElementById("feedbackMessage").value = "";
  });
}


// =====================================================
// BACKEND CONNECTION CHECK
// =====================================================

fetch("/api")
  .then(response => response.json())
  .then(data => {
    console.log("Backend connection:", data.message);
  })
  .catch(error => {
    console.error("Backend connection failed:", error);
  });


// =====================================================
// LOGIN / CREATE ACCOUNT SYSTEM
// =====================================================

const authScreen = document.getElementById("authScreen");
const dashboard = document.getElementById("dashboard");

const loginSection = document.getElementById("loginSection");
const signupSection = document.getElementById("signupSection");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");


// Show login page or dashboard when the page opens
window.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("finSmartToken");

  if (token) {
    authScreen.style.display = "none";
    dashboard.style.display = "block";
    loadExpenses();
  } else {
    authScreen.style.display = "flex";
    dashboard.style.display = "none";
    loginSection.hidden = false;
    signupSection.hidden = true;
  }
});


// Open create account
showSignup.addEventListener("click", function () {
  loginSection.hidden = true;
  signupSection.hidden = false;
});


// Back to login
showLogin.addEventListener("click", function () {
  signupSection.hidden = true;
  loginSection.hidden = false;
});


// Create account
signupForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const status = document.getElementById("accountStatus");

  if (password !== confirmPassword) {
    status.textContent = "❌ Passwords do not match.";
    return;
  }

  try {
    const response = await fetch("/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      status.textContent = "❌ " + data.message;
      return;
    }

    status.textContent = "✅ Account created successfully!";

    setTimeout(function () {
      signupForm.reset();
      status.textContent = "";

      signupSection.hidden = true;
      loginSection.hidden = false;

      document.getElementById("loginEmail").value = email;
    }, 1000);
  } catch (error) {
    console.error("Registration error:", error);
    status.textContent = "❌ Could not connect to the backend.";
  }
});


// Login
loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const loginStatus = document.getElementById("loginStatus");

  try {
    const response = await fetch("/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      loginStatus.textContent = "❌ " + data.message;
      return;
    }

    loginStatus.textContent = "✅ Login successful!";

    localStorage.setItem("finSmartToken", data.token);
    localStorage.setItem("finSmartUser", JSON.stringify(data.user));

    authScreen.style.display = "none";
    dashboard.style.display = "block";

    loadExpenses();
  } catch (error) {
    console.error("Login error:", error);
    loginStatus.textContent = "❌ Could not connect to the backend.";
  }
});


// Logout
const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", function () {
    localStorage.removeItem("finSmartToken");
    localStorage.removeItem("finSmartUser");

    transactions = [];
    renderTransactions();
    updateSummary();
    updateCharts();

    authScreen.style.display = "flex";
    dashboard.style.display = "none";

    loginSection.hidden = false;
    signupSection.hidden = true;

    document.getElementById("loginPassword").value = "";
    document.getElementById("loginStatus").textContent =
      "You have been logged out.";
  });
}


// =====================================================
// REGISTERED USERS COUNT
// =====================================================

async function loadRegisteredUsers() {
  try {
    const response = await fetch("/api/users/count");

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const data = await response.json();

    const registeredUsers = document.getElementById("registeredUsers");

    if (registeredUsers) {
      registeredUsers.textContent = data.totalUsers;
    }
  } catch (error) {
    console.error("Could not load registered users:", error);
  }
}

loadRegisteredUsers();