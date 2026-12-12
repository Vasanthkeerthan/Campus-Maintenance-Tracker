let allRequests = [];
let toastTimer;

const requestTable = document.getElementById("requestTable");
const requestModal = document.getElementById("requestModal");
const requestForm = document.getElementById("requestForm");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const description = document.getElementById("description");
const submitBtn = document.getElementById("submitBtn");
const formError = document.getElementById("formError");

const statusNames = {
    open: "Open",
    in_progress: "In Progress",
    resolved: "Resolved"
};

async function loadRequests() {
    try {
        const response = await fetch("/requests");

        if (!response.ok) {
            throw new Error("Unable to fetch requests");
        }

        allRequests = await response.json();

        allRequests.sort((a, b) => b.request_id - a.request_id);

        updateDashboard();
        filterRequests();

        return true;

    } catch (error) {
        showToast("Unable to load requests. Check server connection.", true);
        document.getElementById("recordCount").textContent =
            "Unable to load requests";
        return false;
    }
}

function updateDashboard() {

    const total = allRequests.length;

    const open = allRequests.filter(
        item => item.status === "open"
    ).length;

    const progress = allRequests.filter(
        item => item.status === "in_progress"
    ).length;

    const resolved = allRequests.filter(
        item => item.status === "resolved"
    ).length;

    document.getElementById("totalCount").textContent = total;
    document.getElementById("openCount").textContent = open;
    document.getElementById("progressCount").textContent = progress;
    document.getElementById("resolvedCount").textContent = resolved;

    const rate = total > 0
        ? Math.round((resolved / total) * 100)
        : 0;

    document.getElementById("resolutionRate").textContent = rate + "%";

    document.getElementById("progressFill").style.width = rate + "%";
}

function displayRequests(requests) {

    requestTable.replaceChildren();

    const emptyState = document.getElementById("emptyState");

    emptyState.hidden = requests.length !== 0;

    requests.forEach(item => {

        const row = document.createElement("tr");

        const idCell = document.createElement("td");
        idCell.textContent = "#REQ-" +
            String(item.request_id).padStart(3, "0");

        const locationCell = document.createElement("td");
        locationCell.textContent = item.location;

        const descriptionCell = document.createElement("td");
        descriptionCell.textContent = item.description;

        const statusCell = document.createElement("td");

        const badge = document.createElement("span");

        badge.className = "badge " + item.status;
        badge.textContent = statusNames[item.status];

        statusCell.appendChild(badge);

        const actionCell = document.createElement("td");

        const select = document.createElement("select");

        select.className = "status-select";

        select.setAttribute(
            "aria-label",
            "Update request " + item.request_id
        );

        Object.entries(statusNames).forEach(([value, label]) => {

            const option = document.createElement("option");

            option.value = value;
            option.textContent = label;

            select.appendChild(option);
        });

        select.value = item.status;

        select.addEventListener("change", async function () {

            select.disabled = true;

            const success = await updateStatus(
                item.request_id,
                select.value
            );

            if (!success) {
                select.value = item.status;
            }

            select.disabled = false;
        });

        actionCell.appendChild(select);

        row.append(
            idCell,
            locationCell,
            descriptionCell,
            statusCell,
            actionCell
        );

        requestTable.appendChild(row);
    });

    document.getElementById("recordCount").textContent =
        `Showing ${requests.length} of ${allRequests.length} requests`;
}

function filterRequests() {

    const search = searchInput.value.toLowerCase().trim();
    const status = statusFilter.value;

    const filtered = allRequests.filter(item => {

        const requestId = "#REQ-" +
            String(item.request_id).padStart(3, "0");

        const matchesSearch =
            item.location.toLowerCase().includes(search) ||
            item.description.toLowerCase().includes(search) ||
            requestId.toLowerCase().includes(search);

        const matchesStatus =
            status === "all" || item.status === status;

        return matchesSearch && matchesStatus;
    });

    document.querySelectorAll(".card").forEach(card => {

        card.classList.toggle(
            "active",
            card.dataset.status === status
        );
    });

    displayRequests(filtered);
}

async function updateStatus(id, status) {

    try {

        const response = await fetch(`/requests/${id}/status`, {

            method: "PATCH",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                status: status
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Update failed");
        }

        const item = allRequests.find(
            request => request.request_id === id
        );

        if (item) {
            item.status = data.status;
        }

        updateDashboard();
        filterRequests();

        showToast("Request status updated successfully");

        return true;

    } catch (error) {

        showToast(error.message, true);
        return false;
    }
}

requestForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const location = document.getElementById("location").value.trim();

    const issue = description.value.trim();

    formError.textContent = "";

    if (!location || !issue) {
        formError.textContent = "Please fill all required fields.";
        return;
    }

    submitBtn.disabled = true;

    try {

        const response = await fetch("/requests", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                location: location,
                description: issue
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to submit request");
        }

        allRequests.unshift(data);

        requestForm.reset();
        requestModal.close();

        searchInput.value = "";
        statusFilter.value = "all";

        document.getElementById("characterCount").textContent =
            "0 / 255";

        updateDashboard();
        filterRequests();

        showToast("Maintenance request registered successfully");

    } catch (error) {

        formError.textContent = error.message;

    } finally {

        submitBtn.disabled = false;
    }
});

function showToast(message, isError = false) {

    const toast = document.getElementById("toast");

    clearTimeout(toastTimer);

    toast.textContent = message;

    toast.className = isError ? "show error" : "show";

    toastTimer = setTimeout(() => {
        toast.className = "";
    }, 3000);
}

document.getElementById("newRequestBtn")
    .addEventListener("click", function () {

        requestForm.reset();

        formError.textContent = "";

        document.getElementById("characterCount").textContent =
            "0 / 255";

        requestModal.showModal();
    });

document.getElementById("closeModal")
    .addEventListener("click", function () {
        requestModal.close();
    });

document.getElementById("cancelBtn")
    .addEventListener("click", function () {
        requestModal.close();
    });

description.addEventListener("input", function () {

    document.getElementById("characterCount").textContent =
        `${description.value.length} / 255`;
});

searchInput.addEventListener("input", filterRequests);

statusFilter.addEventListener("change", filterRequests);

document.querySelectorAll(".card").forEach(card => {

    card.addEventListener("click", function () {

        statusFilter.value = card.dataset.status;

        filterRequests();
    });
});

document.getElementById("refreshBtn")
    .addEventListener("click", async function () {

        const success = await loadRequests();

        if (success) {
            showToast("Dashboard refreshed successfully");
        }
    });

loadRequests();