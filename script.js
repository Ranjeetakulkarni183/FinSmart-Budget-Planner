let transactions = JSON.parse(
  localStorage.getItem("finSmartExpenses") || "null"
) || [
  { name: "Groceries", amount: 1200, category: "Food" },
  { name: "Bus and travel", amount: 650, category: "Transport" },
  { name: "Electricity bill", amount: 1100, category: "Bills" },
  { name: "Shopping", amount: 1500, category: "Shopping" },
  { name: "Restaurant", amount: 800, category: "Food" }
];

let monthlyIncome = Number(
  localStorage.getItem("finSmartIncome")
) || 25000;

let plannedSavings = Number(
  localStorage.getItem("finSmartSavings")
) || 8000;

const money = amount =>
  "₹" + amount.toLocaleString("en-IN");

function renderTransactions() {
  const list = document.getElementById("transactionList");
  list.innerHTML = "";

  transactions.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "transaction";

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = item.name;

    const info = document.createElement("p");
    info.textContent = item.category;

    const amount = document.createElement("span");
    amount.textContent = money(item.amount);

    details.appendChild(name);
    details.appendChild(info);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";
    deleteButton.className = "delete-button";

   deleteButton.addEventListener("click", async function () {
  const confirmed = confirm(
    `Delete "${item.name}" expense?`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `http://localhost:5000/api/expenses/${item.id}`,
      {
        method: "DELETE"
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    transactions.splice(index, 1);

    localStorage.setItem(
      "finSmartExpenses",
      JSON.stringify(transactions)
    );

    renderTransactions();
    updateSummary();
    updateCharts();

    alert("Expense deleted successfully!");

  } catch (error) {
    console.error("Error deleting expense:", error);
    alert("Could not delete expense from backend.");
  }
});

    row.appendChild(details);
    row.appendChild(amount);
    row.appendChild(deleteButton);

    list.appendChild(row);
  });
}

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
          data: [
            transactions.reduce((sum, item) => sum + item.amount, 0)
          ],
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

  budgetChart.data.datasets[1].data = [
    transactions.reduce((sum, item) => sum + item.amount, 0)
  ];

  budgetChart.update();
}

document.getElementById("addButton").addEventListener("click", () => {
  const form = document.getElementById("expenseForm");
  form.hidden = !form.hidden;
});

document.getElementById("expenseForm").addEventListener("submit",async event => {
  event.preventDefault();

  const name = document.getElementById("expenseName").value.trim();
  const amount = Number(
    document.getElementById("expenseAmount").value
  );
  const category = document.getElementById("expenseCategory").value;

  if (!name || !Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid expense and amount.");
    return;
  }

try {
  const response = await fetch("http://localhost:5000/api/expenses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: name,
      amount: amount,
      category: category
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }

  const data = await response.json();

  transactions.push(data.expense);

  localStorage.setItem(
    "finSmartExpenses",
    JSON.stringify(transactions)
  );

  renderTransactions();
  updateSummary();
  updateCharts();

  event.target.reset();
  event.target.hidden = true;

  alert("Expense added successfully!");
  
} catch (error) {
  console.error("Error adding expense:", error);
  alert("Could not save expense to backend.");
}
});

renderTransactions();
updateSummary();
updateCharts();
document.getElementById("monthlyIncomeInput").value = monthlyIncome;
document.getElementById("savingsInput").value = plannedSavings;

document.getElementById("budgetForm").addEventListener("submit", function(event) {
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

  budgetChart.data.datasets[0].data = [monthlyIncome];
  budgetChart.update();

  alert("Monthly budget saved successfully!");
});
/* Custom Savings Goals with Local Storage */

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

    savingsGoals.forEach(function(goal) {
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

        deleteButton.addEventListener("click", function() {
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
    goalForm.addEventListener("submit", function(event) {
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
// ===== FinSmart Feedback Feature =====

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
fetch("http://localhost:5000/api")
    .then(response => response.json())
    .then(data => {
        console.log("Backend connection:", data.message);
    })
    .catch(error => {
        console.error("Backend connection failed:", error);
    });
    async function testBackend() {
    try {
        const response = await fetch(
            "http://localhost:5000/api"
        );

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();
        console.log("Backend connected successfully:", data);
    } catch (error) {
        console.error("Backend connection failed:", error);
    }
}
// ===== FINSMART LOGIN / CREATE ACCOUNT SYSTEM =====

const authScreen = document.getElementById("authScreen");
const dashboard = document.getElementById("dashboard");

const loginSection = document.getElementById("loginSection");
const signupSection = document.getElementById("signupSection");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");


// ===============================
// SHOW LOGIN PAGE FIRST
// ===============================

window.addEventListener("DOMContentLoaded", function () {

    const loggedIn =
        localStorage.getItem("finSmartLoggedIn") === "true";

    if (loggedIn) {

    authScreen.style.display = "none";
    dashboard.style.display = "block";

} else {

    authScreen.style.display = "flex";
    dashboard.style.display = "none";

    loginSection.hidden = false;
    signupSection.hidden = true;
}
});


// ===============================
// OPEN CREATE ACCOUNT
// ===============================

showSignup.addEventListener("click", function () {

    loginSection.hidden = true;
    signupSection.hidden = false;

});


// ===============================
// BACK TO LOGIN
// ===============================

showLogin.addEventListener("click", function () {

    signupSection.hidden = true;
    loginSection.hidden = false;

});


// ===============================
// CREATE ACCOUNT
// ===============================

signupForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const name =
        document.getElementById("signupName").value.trim();

    const email =
        document.getElementById("signupEmail").value.trim();

    const password =
        document.getElementById("signupPassword").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    const status =
        document.getElementById("accountStatus");


    if (password !== confirmPassword) {

        status.textContent =
            "❌ Passwords do not match.";

        return;
    }


    try {

        const response = await fetch(
            "http://localhost:5000/api/users/register",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })
            }
        );


        const data = await response.json();


        if (!response.ok) {

            status.textContent =
                "❌ " + data.message;

            return;
        }


        status.textContent =
            "✅ Account created successfully!";


        // Show login page after successful registration
        setTimeout(function () {

            signupForm.reset();

            status.textContent = "";

            signupSection.hidden = true;
            loginSection.hidden = false;

            document.getElementById("loginEmail").value =
                email;

        }, 1000);


    } catch (error) {

        console.error(
            "Registration error:",
            error
        );

        status.textContent =
            "❌ Could not connect to the backend.";
    }

});

// ===============================
// LOGIN
// ===============================

loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const email =
        document.getElementById("loginEmail").value.trim();

    const password =
        document.getElementById("loginPassword").value;

    const loginStatus =
        document.getElementById("loginStatus");


    try {

        const response = await fetch(
            "http://localhost:5000/api/users/login",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            }
        );


        const data = await response.json();


        if (!response.ok) {

            loginStatus.textContent =
                "❌ " + data.message;

            return;
        }


        // Login successful
        loginStatus.textContent =
            "✅ Login successful!";


        // Store only login status locally
        // Account details are stored in the backend
        localStorage.setItem(
            "finSmartLoggedIn",
            "true"
        );


        // Hide login screen
        authScreen.style.display = "none";

        // Show dashboard
        dashboard.style.display = "block";


    } catch (error) {

        console.error(
            "Login error:",
            error
        );

        loginStatus.textContent =
            "❌ Could not connect to the backend.";
    }

});
// ===== LOGOUT =====

const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
    logoutButton.addEventListener("click", function () {

        // Remove login status
        localStorage.removeItem("finSmartLoggedIn");

        // Show login page
        authScreen.style.display = "flex";

        // Hide dashboard
        dashboard.style.display = "none";

        // Show login section
        loginSection.hidden = false;
        signupSection.hidden = true;

        // Clear login fields
        document.getElementById("loginPassword").value = "";

        // Optional message
        document.getElementById("loginStatus").textContent =
            "You have been logged out.";
    });
}
// ===== REGISTERED USERS COUNT =====

async function loadRegisteredUsers() {
    try {
        const response = await fetch(
            "http://localhost:5000/api/users/count"
        );

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        const registeredUsers =
            document.getElementById("registeredUsers");

        if (registeredUsers) {
            registeredUsers.textContent = data.totalUsers;
        }

    } catch (error) {
        console.error(
            "Could not load registered users:",
            error
        );
    }
}

loadRegisteredUsers();